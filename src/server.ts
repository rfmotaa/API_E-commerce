import { app } from "./app";

for (const name of ["DATABASE_URL", "REDIS_URL", "JWT_SECRET"]) {
    if (!process.env[name]) throw new Error(`${name} não definida`);
}

const port = Number(process.env.PORT ?? 3000);

app.listen(port, (error) => {
    if (error) throw error;
    console.log(`API em http://localhost:${port}`);
});
