from flask import Flask, jsonify, render_template, request, g, session
from werkzeug.security import generate_password_hash, check_password_hash

import sqlite3
import os
import secrets
import click

from pathlib import Path
from datetime import date


# =====================================
# 1. APPLICATION CONFIGURATION
# =====================================

app = Flask(__name__)

app.config["SECRET_KEY"] = (
    os.environ.get("CAMPUSCONNECT_SECRET_KEY")
    or secrets.token_hex(32)
)

app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

DATABASE = Path(__file__).parent / "campusconnect.db"


# =====================================
# 2. DATABASE CONNECTION
# =====================================

def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DATABASE)
        g.db.row_factory = sqlite3.Row

    return g.db


@app.teardown_appcontext
def close_db(error):
    db = g.pop("db", None)

    if db is not None:
        db.close()


# =====================================
# 3. CREATE DATABASE TABLES
# =====================================

def init_db():
    db = get_db()

    db.execute("""
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            deadline TEXT NOT NULL,
            completed INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    db.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL
        )
    """)

    # Check whether role column exists

    columns = db.execute(
        "PRAGMA table_info(users)"
    ).fetchall()

    column_names = [column["name"] for column in columns]

    if "role" not in column_names:
        db.execute("""
            ALTER TABLE users
            ADD COLUMN role TEXT NOT NULL DEFAULT 'student'
        """)

    db.commit()


with app.app_context():
    init_db()



# =====================================
# 4. VALIDATE ANNOUNCEMENT DATA
# =====================================

def validate_data():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return None

    fields = ["title", "description", "date"]

    if not all(
        isinstance(data.get(field), str)
        and data[field].strip()
        for field in fields
    ):
        return None

    return {
        field: data[field].strip()
        for field in fields
    }


# =====================================
# 5. HOMEPAGE
# =====================================

@app.route("/")
def home():
    return render_template("index.html")


# =====================================
# 6. STATUS API
# =====================================

@app.route("/api/status")
def status():
    return jsonify({
        "application": "CampusConnect",
        "status": "Running",
        "version": "3.0",
        "database": "SQLite"
    })


# =====================================
# 7. GET ANNOUNCEMENTS
# =====================================

@app.route("/api/announcements", methods=["GET"])
def get_announcements():
    db = get_db()

    rows = db.execute(
        "SELECT * FROM announcements ORDER BY id DESC"
    ).fetchall()

    announcements = [dict(row) for row in rows]

    return jsonify(announcements)


# =====================================
# 8. ADD ANNOUNCEMENT
# =====================================

@app.route("/api/announcements", methods=["POST"])
def add_announcement():
    data = validate_data()

    if data is None:
        return jsonify({
            "error": "All fields are required"
        }), 400

    db = get_db()

    cursor = db.execute(
        """
        INSERT INTO announcements
        (title, description, date)
        VALUES (?, ?, ?)
        """,
        (
            data["title"],
            data["description"],
            data["date"]
        )
    )

    db.commit()

    return jsonify({
        "id": cursor.lastrowid,
        **data
    }), 201


# =====================================
# 9. UPDATE ANNOUNCEMENT
# =====================================

@app.route("/api/announcements/<int:id>", methods=["PUT"])
def update_announcement(id):
    data = validate_data()

    if data is None:
        return jsonify({
            "error": "All fields are required"
        }), 400

    db = get_db()

    cursor = db.execute(
        """
        UPDATE announcements
        SET title = ?, description = ?, date = ?
        WHERE id = ?
        """,
        (
            data["title"],
            data["description"],
            data["date"],
            id
        )
    )

    db.commit()

    if cursor.rowcount == 0:
        return jsonify({
            "error": "Announcement not found"
        }), 404

    return jsonify({
        "id": id,
        **data
    })


# =====================================
# 10. DELETE ANNOUNCEMENT
# =====================================

@app.route("/api/announcements/<int:id>", methods=["DELETE"])
def delete_announcement(id):
    db = get_db()

    cursor = db.execute(
        "DELETE FROM announcements WHERE id = ?",
        (id,)
    )

    db.commit()

    if cursor.rowcount == 0:
        return jsonify({
            "error": "Announcement not found"
        }), 404

    return jsonify({
        "message": "Announcement deleted"
    })


# =====================================
# 11. STUDENT REGISTRATION
# =====================================

@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid data"
        }), 400

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")

    if not all(
        isinstance(value, str)
        for value in [name, email, password]
    ):
        return jsonify({
            "error": "All fields are required"
        }), 400

    name = name.strip()
    email = email.strip().lower()

    if not name or not email or "@" not in email:
        return jsonify({
            "error": "Invalid name or email"
        }), 400

    if not 8 <= len(password) <= 128:
        return jsonify({
            "error": "Password must be 8-128 characters"
        }), 400

    password_hash = generate_password_hash(password)

    db = get_db()

    try:
        db.execute(
            """
            INSERT INTO users
            (name, email, password_hash)
            VALUES (?, ?, ?)
            """,
            (name, email, password_hash)
        )

        db.commit()

    except sqlite3.IntegrityError:
        db.rollback()

        return jsonify({
            "error": "Email already registered"
        }), 409

    return jsonify({
        "message": "Registration successful"
    }), 201


# =====================================
# 12. STUDENT LOGIN
# =====================================

@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid data"
        }), 400

    email = data.get("email")
    password = data.get("password")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({
            "error": "Invalid credentials"
        }), 400

    email = email.strip().lower()

    db = get_db()

    user = db.execute(
        "SELECT * FROM users WHERE email = ?",
        (email,)
    ).fetchone()

    if not user or not check_password_hash(
        user["password_hash"],
        password
    ):
        return jsonify({
            "error": "Invalid email or password"
        }), 401

    session.clear()

    session["user_id"] = user["id"]

    return jsonify({
        "message": "Login successful",
        "name": user["name"]
    })


# =====================================
# 13. CURRENT LOGGED-IN USER
# =====================================

@app.route("/api/me", methods=["GET"])
def current_user():
    if "user_id" not in session:
        return jsonify({
            "error": "Not logged in"
        }), 401

    db = get_db()

    user = db.execute(
        """
        SELECT id, name, email, role
        FROM users
        WHERE id = ?
        """,
        (session["user_id"],)
    ).fetchone()

    if user is None:
        session.clear()

        return jsonify({
            "error": "User not found"
        }), 401

    return jsonify(dict(user))


# =====================================
# 14. STUDENT LOGOUT
# =====================================

@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()

    return jsonify({
        "message": "Logout successful"
    })

@app.route("/auth")
def auth_page():
    return render_template("auth.html")

# =====================================
# 15. RUN FLASK SERVER
# =====================================
@app.before_request
def protect_announcement_apis():

    protected_endpoints = [
        "add_announcement",
        "update_announcement",
        "delete_announcement"
    ]

    if request.endpoint not in protected_endpoints:
        return None

    if "user_id" not in session:
        return jsonify({
            "error": "Please login first"
        }), 401

    db = get_db()

    user = db.execute(
        "SELECT role FROM users WHERE id = ?",
        (session["user_id"],)
    ).fetchone()

    if user is None or user["role"] != "admin":
        return jsonify({
            "error": "Admin access required"
        }), 403

@app.cli.command("make-admin")
@click.argument("email")
def make_admin(email):
    db = get_db()

    cursor = db.execute(
        "UPDATE users SET role = ? WHERE email = ?",
        ("admin", email.strip().lower())
    )

    db.commit()

    if cursor.rowcount == 0:
        raise click.ClickException("User not found.")

    click.echo("Admin account updated successfully!")

# =====================================
# GET AND ADD PERSONAL TASKS
# =====================================

@app.route("/api/tasks", methods=["GET", "POST"])
def manage_tasks():

    user_id = session.get("user_id")

    if user_id is None:
        return jsonify({"error": "Please login first"}), 401

    db = get_db()

    # GET - Retrieve personal tasks

    if request.method == "GET":

        rows = db.execute(
            """
            SELECT id, title, deadline, completed
            FROM tasks
            WHERE user_id = ?
            ORDER BY completed, deadline
            """,
            (user_id,)
        ).fetchall()

        return jsonify([dict(row) for row in rows])

    # POST - Create a task

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid data"}), 400

    title = data.get("title")
    deadline = data.get("deadline")

    if not isinstance(title, str) or not title.strip():
        return jsonify({"error": "Task title is required"}), 400

    if not isinstance(deadline, str):
        return jsonify({"error": "Deadline is required"}), 400

    try:
        deadline = date.fromisoformat(deadline).isoformat()
    except ValueError:
        return jsonify({"error": "Invalid deadline"}), 400

    cursor = db.execute(
        """
        INSERT INTO tasks (user_id, title, deadline)
        VALUES (?, ?, ?)
        """,
        (user_id, title.strip(), deadline)
    )

    db.commit()

    return jsonify({
        "id": cursor.lastrowid,
        "title": title.strip(),
        "deadline": deadline,
        "completed": 0
    }), 201


# =====================================
# MARK TASK AS COMPLETE OR PENDING
# =====================================

@app.route("/api/tasks/<int:task_id>", methods=["PATCH"])
def update_task(task_id):

    user_id = session.get("user_id")

    if user_id is None:
        return jsonify({"error": "Please login first"}), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid data"}), 400

    completed = data.get("completed")

    if not isinstance(completed, bool):
        return jsonify({"error": "Invalid task status"}), 400

    db = get_db()

    cursor = db.execute(
        """
        UPDATE tasks
        SET completed = ?
        WHERE id = ? AND user_id = ?
        """,
        (int(completed), task_id, user_id)
    )

    db.commit()

    if cursor.rowcount == 0:
        return jsonify({"error": "Task not found"}), 404

    return jsonify({"message": "Task updated successfully"})


# =====================================
# DELETE PERSONAL TASK
# =====================================

@app.route("/api/tasks/<int:task_id>", methods=["DELETE"])
def delete_task(task_id):

    user_id = session.get("user_id")

    if user_id is None:
        return jsonify({"error": "Please login first"}), 401

    db = get_db()

    cursor = db.execute(
        """
        DELETE FROM tasks
        WHERE id = ? AND user_id = ?
        """,
        (task_id, user_id)
    )

    db.commit()

    if cursor.rowcount == 0:
        return jsonify({"error": "Task not found"}), 404

    return jsonify({"message": "Task deleted successfully"})
@app.route("/tasks")
def tasks_page():
    return render_template("tasks.html")

if __name__ == "__main__":
    app.run(debug=True)