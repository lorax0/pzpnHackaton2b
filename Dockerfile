# --- frontend ---
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- backend ---
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
COPY backend/Kibic.Api/Kibic.Api.csproj backend/Kibic.Api/
RUN dotnet restore backend/Kibic.Api/Kibic.Api.csproj
COPY backend/ backend/
RUN dotnet publish backend/Kibic.Api/Kibic.Api.csproj -c Release -o /app --no-restore

# --- runtime: API + frontend pod jednym adresem ---
FROM mcr.microsoft.com/dotnet/aspnet:10.0
RUN apt-get update && apt-get install -y --no-install-recommends tzdata libgssapi-krb5-2 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=api /app ./
COPY --from=web /web/dist ./wwwroot
ENV TZ=Europe/Warsaw
EXPOSE 8080
ENTRYPOINT ["dotnet", "Kibic.Api.dll"]
