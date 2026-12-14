// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  // Fake DataSource, so this unit test does not need a real database
  const dataSource = { query: jest.fn() };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService, { provide: DataSource, useValue: dataSource }],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  it('reports ok when the database answers', async () => {
    dataSource.query.mockResolvedValueOnce([{ '?column?': 1 }]);
    const health = await appController.getHealth();
    expect(health.status).toBe('ok');
    expect(health.database).toBe('up');
  });

  it('reports degraded when the database is down', async () => {
    dataSource.query.mockRejectedValueOnce(new Error('connection refused'));
    const health = await appController.getHealth();
    expect(health.status).toBe('degraded');
    expect(health.database).toBe('down');
  });
});
