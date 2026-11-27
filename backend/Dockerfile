FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
COPY migrations ./migrations
EXPOSE 4000
CMD ["sh","-c","node src/migrate.js && node src/server.js"]
