// Long work in small steps, so that the page can move in between. A step ends at a `yield` in a generator:
//   yield          go on whenever there is time
//   yield 'wait'   nothing to do right now (the graphics card is busy): leave the rest for the next picture
//   yield 0.4      how far this stage is, 0 to 1;   yield 'cloth' | 'shape' | 'paint'   a new stage begins
// drain() does all of it at once, for checks and for small changes.
export const drain = (work) => { for (;;) { const r = work.next(); if (r.done) return r.value; } };
// works for about `ms`; tell(value) hears the stages. true once everything is done
export function spend(work, ms, tell) { const until = performance.now() + ms; do { const r = work.next(); if (r.done) return true; if (r.value === 'wait') return false; if (r.value !== undefined) tell?.(r.value); } while (performance.now() < until); return false; }
