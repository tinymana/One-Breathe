# Adding an online leaderboard

The game only talks to the `LeaderboardAdapter` interface in `src/online/LeaderboardAdapter.ts`:

```ts
submit(discipline, mark): Promise<rank>
top(discipline, n): Promise<LocalMark[]>
```

It ships with `LocalLeaderboard`. `HttpLeaderboard` shows the shape of a remote one:

| Request | Body or query | Response |
| --- | --- | --- |
| `POST /marks/:discipline` | `{ name, v, loc, when, diff }` | `{ rank }` |
| `GET /marks/:discipline?limit=n` | | `[{ name, v, loc, when, diff }]` |

To switch, change the exported `leaderboard` at the bottom of that file. A server should replay the submitted inputs through `DiveSim` with the same seed before accepting a mark, because the browser cannot be trusted.
