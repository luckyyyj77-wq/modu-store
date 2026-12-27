// 스토어 하나가 응답하지 않아도 다른 쪽 결과를 보여줄 수 있게 기다리는 시간을 제한해요.
// 원래 작업을 취소하지는 않고, 결과만 더 기다리지 않아요.
export function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} 응답 시간 초과 (${ms}ms)`)), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}
