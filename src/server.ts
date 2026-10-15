import http from 'node:http';

const port: number = Number(process.env.PORT) || 3000;

const server = http.createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ service: 'diagnostic', ok: true }));
});

server.listen(port, () => {
    console.log(`listening on http://localhost:${port}`);
});