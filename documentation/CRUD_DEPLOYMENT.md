# CRUD Deployment Guide

This change adds full Create, Read, Update and Delete operations for the Sydney DynamoDB table.

## Frontend files
Upload these files from the `frontend` folder to the existing S3 website bucket, overwriting the old objects:
- `index.html`
- `styles.css`
- `app.js`

The API configuration in `config.js` remains unchanged.

## Deploy the Lambda handler
1. Open AWS Lambda in `ap-southeast-2`.
2. Open `multi-region-api-handler`.
3. Open the Code tab and replace the contents of `lambda_function.py` with the code in `backend/lambda_function.py`.
4. Select Deploy.
5. Confirm the function uses the `ProjectRecords` table. The code defaults to this table and reads `TABLE_NAME` if the environment variable is set.
6. The Lambda execution role needs DynamoDB read/write permissions for `ProjectRecords`.

## API Gateway routes
In HTTP API `MultiRegionServerlessAPI`, keep the existing routes and add these routes, each integrated with `multi-region-api-handler`:
- `GET /items/{id}`
- `PUT /items/{id}`
- `DELETE /items/{id}`

Existing routes:
- `GET /health`
- `GET /items`
- `POST /items`

The `$default` stage has auto-deploy enabled, so route changes should deploy automatically.

## Test
- `GET /health`: confirms Lambda health.
- `GET /items`: lists records.
- `POST /items`: creates a record.
- `GET /items/{id}`: returns one record.
- `PUT /items/{id}`: updates its title and description.
- `DELETE /items/{id}`: deletes it.

Test update and delete with a disposable record first. Deletion is permanent.

## Deployment truth
The current live deployment is Sydney (`ap-southeast-2`) only. This CRUD implementation does not deploy a secondary AWS region or enable DynamoDB Global Tables.
