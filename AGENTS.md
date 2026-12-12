| Rule                                                     | Enforcement                                        |
| -------------------------------------------------------- | -------------------------------------------------- |
| One job owns each image, its result and its URLs         | `Batch`, `Job`, `e2e/compression.spec.ts`          |
| At most three nested blocks                              | Oxlint `max-depth`                                 |
| No `any` or `try/catch`                                  | Oxlint `imgcomp/typed-failures`, strict TypeScript |
| Short control labels only. No badges, pills or gradients | `scripts/lint-ui.ts`                               |
