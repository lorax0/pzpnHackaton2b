using Kibic.Api.Extensions;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddAppServices();

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
    app.MapOpenApi();

// W kontenerze (LAN) migracje i seed włącza Database__MigrateOnStartup=true.
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
    await app.InitDatabaseAsync();

// Zbudowany frontend (wwwroot) serwowany z tego samego adresu co API.
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapAppEndpoints();

// SPA: nieznane ścieżki → index.html (react-router), ale nie dla /api.
app.MapFallback("/api/{**rest}", () => Results.NotFound());
app.MapFallbackToFile("index.html");

app.Run();
