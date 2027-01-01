# CRIT — نسخة الويب: نفس السورس، نفس السيرفر، نفس المحرك.
FROM node:22-slim
WORKDIR /app
COPY package.json ./
COPY . .
# الصفحات بتتبني من السورس جوه الصورة، مش من ملفات محفوظة
RUN node build-split2.mjs && node build-net.mjs
ENV PORT=8080
EXPOSE 8080
# CRIT_URL لازم يتظبط على العنوان العام (مثال: https://crit.onrender.com/c)
CMD ["node", "src/net/server.mjs"]
