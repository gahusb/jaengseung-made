import { defineConfig } from 'vitest/config';
import path from 'path';

// unit: lib 순수 함수 / flow: 라우트 핸들러를 실제 호출하는 서비스 플로우 (docs/DEFINITION-OF-DONE.md)
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: ['lib/**/*.test.ts'] } },
      {
        extends: true,
        test: {
          name: 'flow',
          include: ['tests/flows/**/*.test.ts'],
          setupFiles: ['tests/support/setup-flow.ts'],
        },
      },
    ],
  },
});
