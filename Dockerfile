FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev
COPY . .
ENV PORT=3000 DATA_DIR=/app/data
EXPOSE 3000
# First start: load the sample record unless DEMO_DATA=0, then start Mitra.
CMD ["sh", "-c", "if [ ! -f \"$DATA_DIR/db.json\" ] && [ \"${DEMO_DATA:-1}\" != \"0\" ]; then node scripts/seed-demo.js; fi; exec node server.js"]
