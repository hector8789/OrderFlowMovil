export interface Job {
  /** Espera a que termine la ejecución en curso. */
  stop(): Promise<void>;
}

/** Repite una tarea dejando `intervalMs` entre el final de una ejecución y el inicio de la siguiente. */
export function startJob(name: string, intervalMs: number, task: () => Promise<void>): Job {
  let stopped = false;
  let timer: NodeJS.Timeout;
  let current = Promise.resolve();

  const run = () => {
    current = task()
      .catch((error: unknown) => console.error(`Falló la tarea "${name}"`, error))
      .then(() => {
        if (!stopped) timer = setTimeout(run, intervalMs);
      });
  };
  timer = setTimeout(run, intervalMs);

  return {
    async stop() {
      stopped = true;
      clearTimeout(timer);
      await current;
    },
  };
}
