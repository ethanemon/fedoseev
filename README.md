# АвтоЦентр ИП Федосеев А.В. — Система онлайн-записи

## Требования
- Python 3.9+

## Установка и запуск

### Windows
```
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

### macOS / Linux
```
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python app.py
```

Затем откройте браузер: http://127.0.0.1:5000

### Панель администратора
http://127.0.0.1:5000/admin

## Структура базы данных (autoservice.db, SQLite)

Таблица `appointments`:
| Поле           | Тип     | Описание                   |
|----------------|---------|----------------------------|
| id             | INTEGER | PK, автоинкремент          |
| client_name    | TEXT    | ФИО клиента                |
| client_phone   | TEXT    | Телефон                    |
| client_email   | TEXT    | E-mail (необязательно)     |
| date           | TEXT    | Дата (YYYY-MM-DD)          |
| time           | TEXT    | Время (HH:MM)              |
| procedure_type | TEXT    | Тип услуги                 |
| car_brand      | TEXT    | Марка автомобиля           |
| car_year       | INTEGER | Год выпуска                |
| car_number     | TEXT    | Государственный номер      |
| status         | TEXT    | new/confirmed/done/cancelled |
| created_at     | TEXT    | Дата/время создания записи |
