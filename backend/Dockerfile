FROM python:3.11-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 12181
# 소스(./backend)와 업무 페이지(./modules)는 compose 에서 마운트한다. --reload 라서 코드를 고치면 자동 반영된다.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "12181", "--reload", "--reload-dir", "/app", "--reload-dir", "/modules"]
