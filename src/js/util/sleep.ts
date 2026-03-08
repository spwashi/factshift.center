export function runAfterSleep<T>(
  waitTime: number,
  loop: () => Promise<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      loop().then(resolve).catch(reject);
    }, waitTime);
  });
}

export function runThenSleep<T>(
  waitTime: number,
  loop: () => Promise<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    loop()
      .then((result) => {
        setTimeout(() => resolve(result), waitTime);
      })
      .catch(reject);
  });
}
