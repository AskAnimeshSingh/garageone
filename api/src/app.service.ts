import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getRoot() {
    const port = process.env.PORT ?? '3000';
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    return {
      name: 'GarageOne Workshop API',
      status: 'ok',
      message:
        'API is running. Open the Admin Panel to manage the workshop — this root URL is the backend only.',
      version: '1.0.0',
      adminPanel: frontendUrl,
      health: `http://localhost:${port}/`,
      auth: {
        login: 'POST /auth/login',
        me: 'GET /auth/me',
      },
      docs: 'Use the Admin UI at the adminPanel URL, or call REST endpoints with a Bearer JWT.',
    };
  }
}
