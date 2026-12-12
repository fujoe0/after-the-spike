import { DurableObject } from 'cloudflare:workers';
import worker from './worker.mjs';
import { ReplayGatewayCore } from './replay-gateway.mjs';

export class ReplayGateway extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.gateway = new ReplayGatewayCore(ctx, env);
  }

  fetch(request) {
    return this.gateway.fetch(request);
  }
}

export default worker;
