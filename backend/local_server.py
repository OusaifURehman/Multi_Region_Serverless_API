
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os
import uuid
from datetime import datetime, timezone

HOST = "127.0.0.1"
PORT = 8000

DATA_FILE = os.path.join(os.path.dirname(__file__), "items.json")


def load_items():
    if not os.path.exists(DATA_FILE):
        return []

    try:
        with open(DATA_FILE, "r", encoding="utf-8") as file:
            return json.load(file)
    except (json.JSONDecodeError, OSError):
        return []


def save_items(items):
    with open(DATA_FILE, "w", encoding="utf-8") as file:
        json.dump(items, file, indent=4)


class APIHandler(BaseHTTPRequestHandler):

    def send_json(self, status_code, data):
        response = json.dumps(data).encode("utf-8")

        self.send_response(status_code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header(
            "Access-Control-Allow-Methods",
            "GET, POST, OPTIONS"
        )
        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type"
        )
        self.send_header("Content-Length", str(len(response)))
        self.end_headers()
        self.wfile.write(response)

    def do_OPTIONS(self):
        self.send_response(204)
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

    def do_GET(self):

        if self.path == "/health":
            self.send_json(200, {
                "success": True,
                "status": "healthy",
                "region": "local-test-server",
                "message": "Local API is running"
            })
            return

        if self.path == "/items":
            items = load_items()
            self.send_json(200, {
                "success": True,
                "items": items,
                "count": len(items)
            })
            return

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
            raw_data = self.rfile.read(content_length)
            data = json.loads(raw_data.decode("utf-8"))

            if not isinstance(data, dict):
                raise ValueError("Request body must be a JSON object")

            item = {
                **data,
                "id": str(uuid.uuid4()),
                "createdAt": datetime.now(timezone.utc).isoformat(),
                "createdInRegion": "local-test-server"
            }

            items = load_items()
            items.insert(0, item)
            save_items(items)

            self.send_json(201, {
                "success": True,
                "message": "Record created successfully",
                "item": item
            })

        except (ValueError, json.JSONDecodeError):
            self.send_json(400, {
                "success": False,
                "message": "Invalid JSON request"
            })

        except Exception as error:
            self.send_json(500, {
                "success": False,
                "message": str(error)
            })

    def log_message(self, format, *args):
        print("[API]", format % args)


if __name__ == "__main__":
    server = HTTPServer((HOST, PORT), APIHandler)

    print("------------------------------------")
    print(" Multi-Region API - Local Test Server")
    print("------------------------------------")
    print(f"Server running at: http://{HOST}:{PORT}")
    print("Health: http://127.0.0.1:8000/health")
    print("Items:  http://127.0.0.1:8000/items")
    print("Press CTRL + C to stop the server")
    print("------------------------------------")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        server.server_close()
