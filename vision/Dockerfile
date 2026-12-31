# The optional player-tracking service. Build from this folder: docker build -t tapd-vision .
FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY requirements.txt .
# The CPU build of PyTorch. For a GPU, take out the --extra-index-url part.
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu torch==2.14.1+cpu torchvision==0.29.1+cpu && pip install --no-cache-dir -r requirements.txt
COPY app.py team.py check_people.py ./
RUN useradd --create-home app
USER app
EXPOSE 8200
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8200"]
