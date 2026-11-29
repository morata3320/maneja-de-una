FROM node:24-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts
COPY src ./src
COPY contracts ./contracts
USER node
EXPOSE 3121
CMD ["node","src/server.mjs"]
