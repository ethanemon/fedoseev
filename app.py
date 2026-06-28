from flask import Flask, render_template, request, jsonify
import sqlite3
import os
from datetime import datetime, date, timedelta
import os

app = Flask(__name__)
DB_PATH = os.path.join(os.path.dirname(__file__), 'autoservice.db')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_name TEXT NOT NULL,
        client_phone TEXT NOT NULL,
        client_email TEXT,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        procedure_type TEXT NOT NULL,
        car_brand TEXT NOT NULL,
        car_year INTEGER NOT NULL,
        car_number TEXT NOT NULL,
        status TEXT DEFAULT 'new',
        created_at TEXT DEFAULT (datetime('now','localtime'))
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS services (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        duration INTEGER NOT NULL,
        price INTEGER NOT NULL
    )''')
    # Seed services if empty
    c.execute("SELECT COUNT(*) FROM services")
    if c.fetchone()[0] == 0:
        services = [
            ("Замена масла и фильтров", 60, 2500),
            ("Диагностика двигателя", 90, 1500),
            ("Шиномонтаж (4 колеса)", 60, 3000),
            ("Балансировка колёс", 45, 1200),
            ("Замена тормозных колодок", 120, 4500),
            ("ТО по регламенту", 180, 6000),
            ("Кузовной ремонт (локальный)", 240, 8000),
            ("Полировка кузова", 180, 5000),
            ("Замена ремня ГРМ", 240, 7500),
            ("Развал-схождение", 60, 2000),
            ("Промывка форсунок", 90, 3500),
            ("Заправка кондиционера", 60, 2800),
        ]
        c.executemany("INSERT INTO services (name, duration, price) VALUES (?,?,?)", services)
    conn.commit()
    conn.close()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/services')
def get_services():
    conn = get_db()
    services = conn.execute("SELECT * FROM services ORDER BY name").fetchall()
    conn.close()
    return jsonify([dict(s) for s in services])

@app.route('/api/slots')
def get_slots():
    """Return available time slots for a given date."""
    req_date = request.args.get('date')
    if not req_date:
        return jsonify([])
    
    conn = get_db()
    booked = conn.execute(
        "SELECT time FROM appointments WHERE date=? AND status != 'cancelled'",
        (req_date,)
    ).fetchall()
    conn.close()
    
    booked_times = {r['time'] for r in booked}
    
    # Working hours 09:00 – 19:00, slots every 30 min
    slots = []
    start = datetime.strptime("09:00", "%H:%M")
    end   = datetime.strptime("19:00", "%H:%M")
    current = start
    while current < end:
        t = current.strftime("%H:%M")
        slots.append({"time": t, "available": t not in booked_times})
        current += timedelta(minutes=30)
    
    return jsonify(slots)

@app.route('/api/book', methods=['POST'])
def book():
    data = request.get_json()
    required = ['client_name','client_phone','date','time',
                'procedure_type','car_brand','car_year','car_number']
    for f in required:
        if not data.get(f):
            return jsonify({"ok": False, "error": f"Поле '{f}' обязательно"}), 400
    
    conn = get_db()
    # Check slot still free
    exists = conn.execute(
        "SELECT id FROM appointments WHERE date=? AND time=? AND status!='cancelled'",
        (data['date'], data['time'])
    ).fetchone()
    if exists:
        conn.close()
        return jsonify({"ok": False, "error": "Это время уже занято. Выберите другое."}), 409
    
    conn.execute(
        """INSERT INTO appointments
           (client_name, client_phone, client_email, date, time,
            procedure_type, car_brand, car_year, car_number)
           VALUES (?,?,?,?,?,?,?,?,?)""",
        (data['client_name'], data['client_phone'], data.get('client_email',''),
         data['date'], data['time'], data['procedure_type'],
         data['car_brand'], data['car_year'], data['car_number'])
    )
    conn.commit()
    appt_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
    conn.close()
    return jsonify({"ok": True, "id": appt_id})

@app.route('/admin')
def admin():
    return render_template('admin.html')

@app.route('/api/appointments')
def get_appointments():
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM appointments ORDER BY date DESC, time DESC"
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/appointments/<int:appt_id>/status', methods=['PATCH'])
def update_status(appt_id):
    data = request.get_json()
    new_status = data.get('status')
    if new_status not in ('new','confirmed','done','cancelled'):
        return jsonify({"ok": False}), 400
    conn = get_db()
    conn.execute("UPDATE appointments SET status=? WHERE id=?", (new_status, appt_id))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})

if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", 5001))
    app.run(host="0.0.0.0", port=port)
