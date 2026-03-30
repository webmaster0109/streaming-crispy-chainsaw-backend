FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY . /app

CMD ["sh", "-c", "python manage.py makemigrations streaming && python manage.py migrate && python manage.py seed_content && gunicorn netflix_clone.wsgi:application --bind 0.0.0.0:8000"]
