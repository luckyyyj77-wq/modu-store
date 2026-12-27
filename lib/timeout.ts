// 스토어 하나가 응답하지 않아도 다른 쪽 결과를 보여줄 수 있게 기다리는 시간을 제한해요.
// 원래 작업을 취소하지는 않고, 결과만 더 기다리지 않아요.
export function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} 응답 시간 초과 (${ms}ms)`)), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

// 가끔 응답이 멈추는 조회용. delayMs 안에 답이 없거나 실패하면 한 번 더 요청하고, 먼저 성공한 쪽을 써요.
// 여러 번 실행해도 괜찮은 읽기 요청에만 쓰세요.
export function withBackup<T>(run: () => Promise<T>, delayMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let failures = 0;
    let backupStarted = false;
    const attempt = () => {
      run().then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (err) => {
          failures += 1;
          if (failures === 2) reject(err);
          else startBackup();
        }
      );
    };
    const startBackup = () => {
      if (backupStarted) return;
      backupStarted = true;
      clearTimeout(timer);
      attempt();
    };
    const timer = setTimeout(startBackup, delayMs);
    attempt();
  });
}
