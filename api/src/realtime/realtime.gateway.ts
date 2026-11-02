import { Injectable } from '@nestjs/common';
import {
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'socket.io';

@Injectable()
@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: true },
})
export class RealtimeGateway {
  @WebSocketServer()
  server!: Server;

  emitJobStatus(branchId: string, payload: unknown) {
    this.server?.to(`branch:${branchId}`).emit('job-status', payload);
  }

  emitInventoryAlert(branchId: string, payload: unknown) {
    this.server?.to(`branch:${branchId}`).emit('inventory-alert', payload);
  }
}
