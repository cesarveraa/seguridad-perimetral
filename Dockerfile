FROM node:24-alpine AS pagina
WORKDIR /pagina
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /servidor
COPY server/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY server/motor ./motor
COPY server/app ./app
COPY --from=pagina /pagina/out ./pagina
ENV PAGINA=/servidor/pagina BASE_DE_DATOS=/datos/seguridad.db PYTHONUNBUFFERED=1
RUN useradd --system servidor && mkdir /datos && chown servidor /datos
USER servidor
VOLUME /datos
EXPOSE 8015
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8015/api/estado')"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8015"]
