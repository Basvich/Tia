# Architecture Heuristics — .NET Projects

These heuristics help interpret the structure and patterns found in .NET repositories. Apply them during analysis to improve the quality of candidate selection.

## Project Layout Conventions

### Solution-Level
- A `.sln` file at the root means this is a multi-project solution.
- Projects ending in `.Tests`, `.UnitTests`, `.IntegrationTests`, or `.Specs` are test projects — do not analyze them as candidates.
- Projects ending in `.Api`, `.Web`, or `.Host` are entry-point projects. Controllers inside are medium priority unless they contain business logic.

### Folder Naming Conventions
| Folder | Interpretation |
|--------|---------------|
| `Domain/` | High-value: entities, value objects, domain services. HIGH priority. |
| `Application/` or `UseCases/` | High-value: handlers, commands, queries, orchestration. HIGH priority. |
| `Services/` | Medium-to-high: business services. Analyze carefully. |
| `Infrastructure/` | Low priority: adapters, repositories, DB mappings. Skip unless complex. |
| `Controllers/` | Medium: only if they contain non-trivial logic (should be thin). |
| `Helpers/` or `Utils/` | Low priority unless heavily used. |
| `Models/` or `Entities/` | Medium: check for domain logic embedded in entities. |
| `Migrations/` | Skip. EF Core migrations are not test candidates. |

## Pattern Recognition

### High-Value Patterns (HIGH priority candidates)

- **Command/Query Handlers** — Classes ending in `Handler` (MediatR, CQRS pattern). These orchestrate business logic.
  ```csharp
  public class CreateOrderHandler : IRequestHandler<CreateOrderCommand, Result<OrderDto>>
  ```

- **Domain Services** — Classes with names like `XxxService`, `XxxManager`, `XxxCalculator` that operate on domain entities.

- **Domain Entities with behavior** — Entities with non-trivial methods beyond simple getters/setters.
  ```csharp
  public void Apply(OrderItem item) { ... }
  public bool CanBeConfirmed() { ... }
  ```

- **Validators** — FluentValidation validators (`AbstractValidator<T>`) with complex rules.

- **Specification pattern** — Classes implementing `ISpecification<T>`.

- **Factory methods** — Static or instance factories with branching logic.

### Medium-Value Patterns (MEDIUM priority)

- **API Controllers** — Thin controllers are low priority, but flag if they contain:
  - Business logic directly
  - Complex authorization checks
  - Manual mapping logic

- **Repository implementations** — Only if they contain query-building logic (not simple CRUD).

- **Extension methods** — Utility extensions with complex transformations.

- **Decorators/Pipelines** — MediatR pipeline behaviors (`IPipelineBehavior<,>`).

### Low-Value Patterns (LOW priority or skip)

- EF Core `DbContext` configurations
- AutoMapper profiles (unless mapping has conditional logic)
- DI registration classes (e.g., `Startup.cs`, `DependencyInjection.cs`)
- Simple DTOs and plain model classes with no behavior
- Database migration files

## Namespace Heuristics

Use the root namespace to infer architecture style:

- `*.Domain.*` → Domain-Driven Design — HIGH priority for domain model
- `*.Application.*` → Application layer — HIGH priority for use cases
- `*.Core.*` → Usually business core — HIGH to MEDIUM priority
- `*.Infrastructure.*` → Infrastructure — LOW priority
- `*.Presentation.*` or `*.Api.*` → Presentation layer — LOW to MEDIUM priority
- `*.Shared.*` or `*.Common.*` → Shared utilities — LOW priority unless complex

## Common Test Gaps

These patterns are frequently untested and should be flagged:

1. **Guard clauses** — `ArgumentNullException`, `ArgumentException` throwing in constructors or methods.
2. **State machines** — Enums + switch/if chains that drive state transitions.
3. **Retry/resilience logic** — Polly policies, manual retry loops.
4. **Date/time dependent logic** — Code using `DateTime.Now` or `DateTimeOffset.UtcNow`.
5. **Conditional aggregations** — LINQ queries with complex `Where`/`Select` chains over domain collections.
6. **Recursive methods** — Flag these explicitly as high-value test candidates.
7. **Concurrency code** — `async`/`await` with `Task.WhenAll`, `CancellationToken` usage, locks.
