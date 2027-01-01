# URL Shortener - Express

A lightweight WambuLabs URL shortening application using
Node.js, Express and native SQLite.

## Features

- Random short codes
- Custom aliases
- Duplicate alias protection
- HTTP redirects
- Click tracking
- Persistent SQLite storage
- Copy-to-clipboard functionality
- Responsive dashboard

## Requirements

Node.js with built-in node:sqlite support and npm.

## Installation

    npm install

## Running

    npm start

Open http://127.0.0.1:8393.

## API endpoints

    POST /api/links
    GET /api/links
    GET /s/:code

POST /api/links accepts a JSON object with url and an optional alias.

Only HTTP and HTTPS destinations are accepted.
Destination URLs are not fetched by the server.

## Tests

    npm test

Automated tests use an isolated in-memory SQLite database.

## Application structure

- app.js: Express API, redirects and database
- public/: Browser dashboard
- test/: Automated integration tests

## Limitations

This application is intended for local learning and development.
Shortened URLs use a local address and are not accessible from
other machines unless the application is deployed publicly.

Public deployment requires authentication, abuse prevention,
rate limiting and an appropriate public domain.

Visit counts include repeated requests and automated clients.

## License

MIT - WambuLabs
