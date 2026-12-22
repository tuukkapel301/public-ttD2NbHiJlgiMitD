# Vaihe 1: Rakennusvaihe (build stage)
FROM node:20 AS build

# Työskentelykansio /app
WORKDIR /app

RUN apt-get update && apt-get install -y git curl

# Kopioidaan package.json ja package-lock.json (tai yarn.lock) riippuvuuksien asentamista varten
COPY package*.json ./

COPY tsconfig.json ./

RUN npm install -g npm@latest

# Asennetaan kaikki riippuvuudet
RUN npm install

# Kopioidaan lähdekoodit /src kansiosta konttiin
COPY ./src ./src

# Käännetään TypeScript koodiksi
RUN npm run build --verbose

# Vaihe 2: Tuotantovaihe (production stage)
FROM node:20-slim

RUN apt-get update && apt-get install -y git

# Työskentelykansio /app
WORKDIR /app

# Kopioidaan dist-kansio ja node_modules rakennusvaiheesta
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules

# Asetetaan ympäristömuuttuja (voit määrittää omaa ympäristömuuttujia tarpeen mukaan)
ENV NODE_ENV=production

# Portti, johon sovellus kuuntelee
EXPOSE 5000

# Käynnistetään sovellus
CMD ["node", "dist/server.js"]
