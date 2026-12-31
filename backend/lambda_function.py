import json
import os
import uuid
import hashlib
from boto3.dynamodb.types import TypeSerializer
from datetime import datetime, timezone
from decimal import Decimal

import boto3
from botocore.exceptions import ClientError

REGION = os.environ.get("AWS_REGION", "ap-southeast-2")
TABLE_NAME = os.environ.get("TABLE_NAME", "ProjectRecords")
dynamodb = boto3.resource("dynamodb", region_name=REGION)
table = dynamodb.Table(TABLE_NAME)

HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Idempotency-Key"
}


def json_default(value):
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    raise TypeError(f"Unsupported type: {type(value).__name__}")


def response(status_code, payload):
    return {
        "statusCode": status_code,
        "headers": HEADERS,
        "body": json.dumps(payload, default=json_default)
    }


def lambda_handler(event, context):
    try:
        method = (
            event.get("requestContext", {}).get("http", {}).get("method")
            or event.get("httpMethod", "GET")
        ).upper()

        path_parameters = event.get("pathParameters") or {}
        record_id = path_parameters.get("id")

        raw_path = event.get("rawPath") or event.get("path") or ""
        if method == "OPTIONS":
            return response(200, {"success": True})

        if method == "GET" and raw_path.rstrip("/") == "/health":
            return response(200, {
                "success": True,
                "status": "healthy",
                "message": "Multi Region Serverless API is running!",
                "region": REGION,
                "service": "AWS Lambda"
            })

        if method == "GET" and raw_path.rstrip("/") == "/items":
            result = table.scan()
            items = [item for item in result.get("Items", []) if not str(item.get("id", "")).startswith("idempotency#")]
            while result.get("LastEvaluatedKey"):
                result = table.scan(ExclusiveStartKey=result["LastEvaluatedKey"])
                items.extend(item for item in result.get("Items", []) if not str(item.get("id", "")).startswith("idempotency#"))
            items.sort(key=lambda item: item.get("createdAt", ""), reverse=True)
            return response(200, {
                "success": True,
                "items": items,
                "count": len(items),
                "region": REGION,
                "service": "AWS Lambda"
            })

        body = {}
        if event.get("body"):
            body = json.loads(event["body"])
            if not isinstance(body, dict):
                return response(400, {"success": False, "message": "Request body must be a JSON object."})

        if method == "POST" and raw_path.rstrip("/") == "/items":
            title = str(body.get("title") or body.get("name") or "").strip()
            description = str(body.get("description") or "").strip()
            if not title:
                return response(400, {"success": False, "message": "Record title is required."})

            item = {
                "id": str(uuid.uuid4()),
                "title": title,
                "name": title,
                "description": description,
                "createdAt": datetime.now(timezone.utc).isoformat(),
                "createdInRegion": REGION
            }
            idempotency_key = (event.get("headers") or {}).get("idempotency-key") or (event.get("headers") or {}).get("Idempotency-Key")
            if idempotency_key:
                if len(str(idempotency_key)) > 200:
                    return response(400, {"success": False, "message": "Idempotency-Key is too long."})
                key_item_id = "idempotency#" + str(idempotency_key)
                fingerprint = hashlib.sha256(json.dumps({"title": title, "description": description}, sort_keys=True).encode("utf-8")).hexdigest()
                marker = {
                    "id": key_item_id,
                    "requestHash": fingerprint,
                    "responseItem": item,
                    "createdAt": item["createdAt"]
                }
                serializer = TypeSerializer()
                try:
                    table.meta.client.transact_write_items(TransactItems=[
                        {"Put": {
                            "TableName": TABLE_NAME,
                            "Item": {key: serializer.serialize(value) for key, value in marker.items()},
                            "ConditionExpression": "attribute_not_exists(id)"
                        }},
                        {"Put": {
                            "TableName": TABLE_NAME,
                            "Item": {key: serializer.serialize(value) for key, value in item.items()},
                            "ConditionExpression": "attribute_not_exists(id)"
                        }}
                    ])
                except ClientError as transaction_error:
                    existing = table.get_item(Key={"id": key_item_id}, ConsistentRead=True).get("Item")
                    if not existing:
                        raise transaction_error
                    if existing.get("requestHash") != fingerprint:
                        return response(409, {"success": False, "message": "Idempotency key was already used with a different request."})
                    return response(200, {
                        "success": True,
                        "message": "Duplicate request safely ignored; original record returned.",
                        "item": existing.get("responseItem"),
                        "region": REGION,
                        "idempotentReplay": True
                    })
            else:
                table.put_item(Item=item)
            return response(201, {
                "success": True,
                "message": "Record created successfully.",
                "item": item,
                "region": REGION
            })

        if not record_id:
            return response(404, {"success": False, "message": "Record route not found."})

        if method == "GET":
            result = table.get_item(Key={"id": record_id})
            item = result.get("Item")
            if not item:
                return response(404, {"success": False, "message": "Record not found."})
            return response(200, {"success": True, "item": item, "region": REGION})

        if method == "PUT":
            title = str(body.get("title") or "").strip()
            description = str(body.get("description") or "").strip()
            if not title:
                return response(400, {"success": False, "message": "Record title is required."})

            existing = table.get_item(Key={"id": record_id}).get("Item")
            if not existing:
                return response(404, {"success": False, "message": "Record not found."})

            updated_at = datetime.now(timezone.utc).isoformat()
            table.update_item(
                Key={"id": record_id},
                UpdateExpression="SET #title = :title, #name = :title, #description = :description, updatedAt = :updatedAt",
                ExpressionAttributeNames={
                    "#title": "title",
                    "#name": "name",
                    "#description": "description"
                },
                ExpressionAttributeValues={
                    ":title": title,
                    ":description": description,
                    ":updatedAt": updated_at
                }
            )
            updated = table.get_item(Key={"id": record_id}).get("Item")
            return response(200, {
                "success": True,
                "message": "Record updated successfully.",
                "item": updated,
                "region": REGION
            })

        if method == "DELETE":
            result = table.delete_item(
                Key={"id": record_id},
                ReturnValues="ALL_OLD"
            )
            deleted = result.get("Attributes")
            if not deleted:
                return response(404, {"success": False, "message": "Record not found."})
            return response(200, {
                "success": True,
                "message": "Record deleted successfully.",
                "item": deleted,
                "region": REGION
            })

        return response(405, {"success": False, "message": "Method not allowed."})

    except json.JSONDecodeError:
        return response(400, {"success": False, "message": "Invalid JSON request body."})
    except ClientError as error:
        print("DynamoDB error:", error.response.get("Error", {}).get("Message", str(error)))
        return response(500, {"success": False, "message": "Database operation failed."})
    except Exception as error:
        print("Unhandled error:", str(error))
        return response(500, {"success": False, "message": "Internal server error."})
