
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os
from datetime import datetime, timezone
from uuid import uuid4

HOST = "127.0.0.1"
PORT = 8001
REGION = "eu-west-1"

DATA_FILE = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "items.json"
)


def read_items():
    if not os.path.exists(DATA_FILE):
        return []

    try:
        with open(DATA_FILE, "r", encoding="utf-8") as file:
            data = json.load(file)
            return data if isinstance(data, list) else []

    except (json.JSONDecodeError, OSError):
        return []


def save_items(items):
    with open(DATA_FILE, "w", encoding="utf-8") as file:
        json.dump(items, file, indent=4)


class APIHandler(BaseHTTPRequestHandler):

    def send_json(self, status, data):
        response = json.dumps(data).encode("utf-8")

        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(response)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header(
            "Access-Control-Allow-Methods",
            "GET, POST, OPTIONS"
        )
        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type"
        )
        self.end_headers()
        self.wfile.write(response)

    def do_OPTIONS(self):
        self.send_json(200, {"success": True})

    def do_GET(self):

        if self.path == "/health":
            self.send_json(200, {
                "success": True,
                "status": "healthy",
                "region": REGION,
                "message": "Secondary API is running"
            })

        elif self.path == "/items":
            self.send_json(200, {
                "success": True,
                "region": REGION,
                "items": read_items()
            })

        else:
            self.send_json(404, {
                "success": False,
                "message": "Endpoint not found"
            })

    def do_POST(self):

        if self.path != "/items":
            self.send_json(404, {
                "success": False,
                "message": "Endpoint not found"
            })
            return

        try:
            content_length = int(
                self.headers.get("Content-Length", 0)
            )

            if content_length <= 0:
                self.send_json(400, {
                    "success": False,
                    "message": "Request body is empty"
                })
                return

            raw_data = self.rfile.read(content_length)
            data = json.loads(raw_data.decode("utf-8"))

            if not isinstance(data, dict):
                self.send_json(400, {
                    "success": False,
                    "message": "Invalid request format"
                })
                return

            title = (
                data.get("title") or
                data.get("name") or
                ""
            )

            description = data.get("description", "")

            if not isinstance(title, str) or not title.strip():
                self.send_json(400, {
                    "success": False,
                    "message": "Item title is required"
                })
                return

            items = read_items()

            item = {
                "id": str(uuid4()),
                "title": title.strip(),
                "name": title.strip(),
                "description": str(description),
                "createdAt": datetime.now(
                    timezone.utc
                ).isoformat(),
                "createdInRegion": REGION
            }

            items.insert(0, item)
            save_items(items)

            self.send_json(201, {
                "success": True,
                "message": "Item created successfully",
                "item": item,
                "region": REGION
            })

        except json.JSONDecodeError:
            self.send_json(400, {
                "success": False,
                "message": "Invalid JSON data"
            })

        except (ValueError, OSError) as error:
            self.send_json(500, {
                "success": False,
                "message": str(error)
            })


if __name__ == "__main__":
    server = HTTPServer((HOST, PORT), APIHandler)

    print(
        f"Secondary server running at http://{HOST}:{PORT}"
    )
    print(f"Region: {REGION}")
    print(f"Data file: {DATA_FILE}")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nSecondary server stopped.")
    finally:
        server.server_close()
