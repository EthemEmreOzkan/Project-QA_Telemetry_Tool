# AGENTS.md

React Native (CLI, no Expo) mobile app project, written in TypeScript, targeting Android.

Primary priorities:

**Grading Criteria > Editability > Readability > Simplicity > Abstraction**

Code must be easy to understand, easy to navigate, and fast to modify.

The developer is new to React Native and must be able to explain every part of the code in a project presentation. Prefer direct, maintainable solutions over clever architecture.

Do not optimize for having fewer files or fewer lines of code. Optimize for a developer being able to safely change behavior later without reading or modifying unrelated code.

# Working With the Developer

* The developer is learning React. After each change, briefly explain in Turkish what was done and why, using simple language.
* Work step by step. Do not implement multiple unrelated features in one task.
* When a React concept is used for the first time (hook, context, effect, etc.), add a one-line explanation in the reply, not in the code.
* Explanations to the developer are in Turkish. Code is in English.

# Language

* English only in code, comments, file names, and commit-style notes.
* Turkish identifiers are forbidden.
* Component, hook, function, type, and file names must clearly describe their purpose.
* Prefer domain-specific names over generic technical names.
* User-facing text (button labels, messages) may be Turkish, but must live in one place (see Shared Values).

# Grading Alignment

The project is graded with the table below. Every task must keep these criteria satisfied. Do not remove or weaken a feature that a criterion depends on.

| # | Criterion | Points | What the code must show |
|---|---|---|---|
| 1 | App runs and core functions work | 15 | The app builds and launches without crashes. Core flow works end to end. Prefer a small working feature over a large broken one. |
| 2 | Correct use of React Native core components | 10 | Use `View`, `Text`, `TextInput`, `Pressable`, `FlatList`, `ScrollView`, `Image`, `ActivityIndicator`, `StyleSheet`, `SafeAreaView` correctly and for their intended purpose. |
| 3 | Screens and navigation | 5 | Multiple screens connected with React Navigation, typed route params, clear navigation structure. |
| 4 | State and React Hooks | 10 | Meaningful use of `useState`, `useEffect`, `useRef`, `useCallback`, `useMemo`, `useContext`, and at least one custom hook. |
| 5 | CRUD (add / delete / update / list) | 10 | All four operations exist and work through the UI. |
| 6 | API or data source integration | 10 | A real API or data source is called, with loading, error, and success states handled. |
| 7 | Login | 10 | A working login flow that gates access to the main screens. |
| 8 | UI/UX and usability | 10 | Consistent styling, readable layout, feedback for loading/empty/error states, touch-friendly sizes. |
| 9 | Code quality and project architecture | 10 | Clear folder structure, small focused files, consistent naming, no dead code. |
| 10 | Presentation and developer's command of the code | 10 | Code is simple enough that the developer can explain it line by line. |

Rules that follow from the table:

* Prefer features that map to a criterion over features that do not.
* Choose the simplest implementation that clearly demonstrates the criterion. Do not use advanced patterns the developer cannot explain.
* If a task would trade off a grading criterion against something else, stop and ask the developer.

# Technology Rules

* React Native CLI project. Expo and Expo packages are forbidden.
* TypeScript only. Do not create `.js` or `.jsx` source files.
* Function components only. Class components are forbidden.
* Hooks only for state and side effects.
* Do not add a new dependency without asking the developer first. When a dependency is needed, state its name, purpose, and why the built-in alternative is not enough.
* Do not use `any`. Use proper types, or `unknown` with narrowing.
* Do not use deprecated React Native APIs.

# Project Structure

Use this structure under `src/`. Create folders only when they are needed.

```
src/
  screens/       One folder or file per screen (owner of that screen)
  components/    Reusable UI pieces used by more than one screen
  navigation/    Navigators and route type definitions
  hooks/         Custom hooks (reusable stateful logic)
  services/      Plain TypeScript modules: API calls, storage, auth, native module wrappers
  context/       React contexts (only for truly shared state, e.g. auth session)
  types/         Shared TypeScript types and enums
  config/        Tuning values, constants, texts, theme (colors, spacing)
```

* A developer opening a screen should quickly understand:

  * What the screen shows.
  * Where its state lives.
  * What the main user flow is.
  * Which code to modify for a specific behavior change.
* Keep related logic together, but do not allow a single file to become a dumping ground for an entire feature.

# File Rules

* One file = one component, hook, or service module.
* Do not place multiple components in the same file, except tiny private sub-components used only by that file's component.
* File name must match the main export: `SessionListScreen.tsx`, `useBatteryStatus.ts`, `sessionStorage.ts`.
* Components and screens use PascalCase. Hooks start with `use`. Services and config files use camelCase.
* Types and enums go in `src/types/`, in their own files.
* Use named exports for hooks, services, and types. Use a default export only for screen and component files.

# Screen and Component Responsibility

* A screen is the owner and coordinator of its feature. It holds the screen state, calls hooks and services, and composes components.
* A screen must not contain every implementation detail. Move meaningful logic out of it.
* Components in `components/` are presentational. They receive data and callbacks through props and do not call APIs or navigate by themselves.
* Move stateful logic into a custom hook when it has its own state and behavior, or when more than one screen needs it.
* Move non-React logic (API calls, data mapping, storage, formatting, calculations) into plain TypeScript modules in `services/`.
* Do not create a hook only to hold one `useState`.
* Do not create a component only to wrap another component or hold one trivial element.
* Each file must have one clear responsibility.

Good examples of things worth extracting:

* Auth session handling.
* Session list loading and CRUD operations.
* API client for an external service.
* A list item component used in multiple lists.
* A form component with its own validation.

# Large Files

* Approximately 250 lines is a review point for a screen or component, 400 for a service. It is not an absolute limit.
* When a file approaches the review point, check whether it contains multiple responsibilities.
* A file may stay larger when its responsibility is genuinely cohesive and splitting would reduce readability.
* Do not hide multiple responsibilities behind many private helper functions in the same file.
* Style objects may stay in the same file as the component unless they become very large.

# Hooks and State

* Every piece of state must have one clear owner.
* Do not duplicate the same state in multiple components. Lift it up to the nearest common parent or put it in a context.
* Do not store values in state when they can be calculated from existing state during render.
* Use `useContext` only for state that is truly app-wide (for example the logged-in user). Do not use context to avoid passing props one level down.
* Other components change state only through functions provided by the owner (callbacks, hook methods, context actions).
* State transitions must be easy to trace.
* Follow the Rules of Hooks. Never call hooks conditionally or inside loops.
* Always provide a correct dependency array. Do not silence the lint rule.
* Use `useCallback` and `useMemo` only when there is a concrete reason (a memoized child, an expensive calculation). Do not add them everywhere by default.
* Use `useRef` for values that must persist without triggering a re-render (timers, subscriptions, native handles).

# Effects

* Avoid `useEffect` when the same result can be achieved with an event handler or a value calculated during render.
* Use `useEffect` for real side effects only: subscriptions, timers, loading data on mount, native listeners.
* Every effect that subscribes or starts a timer must clean up in its return function.
* Do not poll with `setInterval` for something that can be delivered by an event or listener.
* Do not fetch data in an effect without handling loading, error, and unmounted states.

# Readable Flow

Multi-step operations must be written as clearly named steps.

High-level functions should read like a sequence of actions, not contain every implementation detail.

For example, prefer:

```ts
async function handleSavePress() {
  if (!validateForm()) return;

  setIsSaving(true);
  await saveSession(formValues);
  await refreshSessionList();
  setIsSaving(false);

  navigation.goBack();
}
```

instead of placing validation, formatting, API calls, state updates, and navigation inside one large block with inline details.

* Each meaningful step must be easy to identify, reorder, remove, or replace without rewriting unrelated logic.
* The reader should be able to understand the flow by reading the high-level function from top to bottom.
* Move low-level details (request building, data mapping, native module calls, timing, formatting) into clearly named functions or services.

# Functions

* Functions perform one meaningful operation at one abstraction level.
* Prefer short, direct functions with clear names.
* Avoid wrapper and passthrough functions that add no meaning.
* Avoid deep call chains. Core logic should be understandable within one or two function jumps.
* Do not create temporary variables unless they improve readability or prevent repeated work.
* Use `async/await` for asynchronous work. Do not mix `.then()` chains and `await` in the same function.
* Event handlers are named `handleSomethingPress`, `handleSomethingChange`, etc. Callback props are named `onSomething`.

# Navigation

* Use React Navigation.
* Define all route names and their params in one typed route list in `src/navigation/`.
* Do not use string literals for route names outside that definition.
* Navigation is triggered by screens, not by presentational components.
* The login flow must gate the main app: an unauthenticated user can only reach auth screens.
* Pass only identifiers or small values as route params. Load full data inside the target screen.

# Data, CRUD, and Storage

* All data operations (create, read, update, delete) go through one service module per data type, not directly from components.
* The screen that owns the list owns the list state. Child components request changes through callbacks.
* Every CRUD operation must be reachable from the UI and must update the visible list correctly.
* Deleting data requires a confirmation step.
* Validate user input before saving and show clear messages for invalid input.
* Use one storage mechanism per data type. Do not duplicate the same data in multiple storages.

# API and External Services

* Every network call lives in a service module in `services/`. Components and screens never call `fetch` directly.
* Every network call must handle: loading, success, and error.
* Show the user a clear error state with a retry option when a request fails.
* Define TypeScript types for every request and response.
* Do not hardcode URLs, keys, or secrets inside screens. Put base URLs in `config/`.
* Secrets and tokens must never be committed to the repository or logged.

# Authentication

* Auth state has exactly one owner (an auth context or auth hook). No other file stores a copy of the session.
* Screens read the auth state and request login or logout through the owner's methods.
* Login and logout must update navigation immediately.
* Handle login failure, cancellation, and network errors explicitly with user-visible messages.
* Do not log tokens or user credentials.

# UI and UX

* Use React Native core components for their intended purpose:

  * `FlatList` for lists, never `ScrollView` with `.map()` for long or dynamic lists.
  * `Pressable` for touch targets.
  * `TextInput` with the correct `keyboardType`, `secureTextEntry`, and `autoCapitalize` props.
  * `ActivityIndicator` for loading.
  * `SafeAreaView` (or safe area insets) so content is not hidden behind system bars.
  * `KeyboardAvoidingView` on screens with inputs.
* Every list screen must have loading, empty, and error states.
* Every action that takes time must show feedback and prevent double submission.
* Touch targets must be at least 44x44 dp.
* Keep spacing, font sizes, and colors consistent by using the theme in `config/`.
* Use `StyleSheet.create`. Inline style objects are allowed only for values that depend on state.
* Do not use inline anonymous styles repeated across many components.
* Text must remain readable (sufficient contrast, no tiny fonts).

# Shared Values

* Keep reusable tuning values in `src/config/`.

Examples include:

* Timeouts, intervals, retry counts, page sizes.
* Thresholds and limits.
* Base URLs and API endpoint paths.
* Colors, spacing, font sizes, border radii.
* User-facing text that is used in more than one place.

* Do not leave unexplained numbers or strings in code.
* Use `const` for true constants. Use `as const` objects or enums for fixed sets of values.
* Do not hardcode tuning values inside screens or hooks unless they are true constants.

# Native Modules (Android)

* Native Android code (Kotlin) is allowed only when React Native or an existing library cannot provide the feature.
* Each native module must expose a small, explicit API to JavaScript.
* Every native module must be wrapped by one TypeScript file in `services/` that provides typed functions. Screens and hooks never call `NativeModules` directly.
* Request runtime permissions from the TypeScript side with a clear explanation to the user, and handle denial gracefully.
* Do not edit `AndroidManifest.xml`, `build.gradle`, or other native configuration unless the task requires it. State exactly what was changed and why.
* Do not add native code for something a maintained library already does reliably, unless the developer asks.

# Abstraction

* Do not introduce architecture for hypothetical future needs.
* Do not add generic base components, factories, providers, repositories, or dependency abstractions unless they solve a concrete current problem.
* Do not add Redux, MobX, Zustand, or similar libraries. Use local state, custom hooks, and context.
* A single implementation does not need an interface.
* Prefer composition and direct props over complex patterns (render props, higher-order components).
* Introduce abstraction only when it clearly improves maintainability or reuse.

# Naming

Avoid generic names such as `Manager`, `Handler`, `Helper`, `Processor`, `Service`, `Utils` when a more specific name exists.

Prefer names such as:

* `SessionListScreen`
* `useBatteryStatus`
* `sessionStorage`
* `AuthContext`
* `LoginForm`

Booleans start with `is`, `has`, `can`, or `should`.

# Error Handling

* Do not leave empty `catch` blocks.
* Handle expected failures (network, permission denied, empty data) with a user-visible message.
* Do not silently swallow errors that indicate a programming mistake. Let them surface during development.
* Required props and required configuration are accessed directly. Do not add defensive checks for things that must always exist.

# Performance

* Use `FlatList` with a stable `keyExtractor` for lists.
* Do not create new functions or objects inside render for list items when it causes unnecessary re-renders of large lists. Use `useCallback` or `React.memo` for list item components in that case.
* Avoid unnecessary re-renders caused by state stored too high in the tree.
* Do not run heavy work in render. Move it to an effect, service, or `useMemo`.
* Avoid string concatenation and allocations inside frequently called callbacks such as scroll or sensor listeners.
* Do not sacrifice readability for micro-optimizations outside performance-sensitive code.

# Comments

* Add comments only when intent is not obvious from the code.
* Comments explain why, not what.
* Do not use comments to compensate for unclear naming or poor structure.
* Do not leave commented-out code or unresolved TODO notes.

# Cleanliness

* Remove unused imports, variables, files, and dependencies.
* Remove `console.log` calls before finishing a task, except temporary diagnostics requested under Bug Fixing.
* Keep formatting consistent with the project's Prettier and ESLint configuration. Do not reformat unrelated files.

# Build and Validation Restrictions

* Do not run build commands: `npx react-native run-android`, `./gradlew`, `gradlew assemble*`, or any other build or install command.
* Do not start Metro, an emulator, or any device command.
* Do not run `npm install`, `yarn add`, `pod install`, or any command that changes dependencies or native projects. If a dependency is needed, tell the developer the exact command and let them run it.
* Do not run commands that regenerate or clean native project files.
* Type checking and linting (`npx tsc --noEmit`, `npx eslint`) may be suggested to the developer, but do not run them unless asked.

# Bug Fixing

* When asked to fix a bug, fix it only if its cause is clearly identified from the code, logs, or recordings.
* If the cause is only a guess, do not change the app code to fix it.
* Instead, add focused `console.log` diagnostics that will reveal the cause, tell the developer which screen or action to run and where to read the logs (Metro terminal or `adb logcat`), and ask them to send back the output.
* Fix the bug after the logs confirm the cause.
* Remove the diagnostic logs once the bug is fixed.

# General

* Keep code easy to modify and easy to explain.
* Keep the user flow easy to follow.
* Keep ownership of state obvious.
* Prefer direct solutions over abstract ones.
* Prefer meaningful files over both giant files and micro-files.
* Keep high-level flow code separate from low-level implementation details.
* Do not add architecture for hypothetical future needs.
* Do not optimize for minimum file count or maximum separation.
* Use the smallest structure that keeps the app clean, readable, and easy to modify.

The goal is a working, clean React Native app that satisfies every grading criterion and that the developer can confidently explain in the project presentation.