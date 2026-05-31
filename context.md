# Project Context: BillingBuddy

Welcome to **BillingBuddy**, a full-stack billing and invoicing application. This file serves as a reference for AI agents and developers working on this codebase to ensure consistency in development, architectural patterns, and tool usage.

---

## 🛠️ Tech Stack & Requirements

### Backend (Spring Boot)
- **Java Version:** 21 (configured in `pom.xml` via `<java.version>21</java.version>`)
- **Framework:** Spring Boot `4.0.6` (using `spring-boot-starter-parent`)
- **Build Tool:** Maven (includes Maven Wrapper `./mvnw` and `mvnw.cmd`)
- **Key Dependencies:**
  - `spring-boot-starter-webmvc` (REST APIs & Web MVC)
  - `spring-boot-starter-data-jpa` (ORM / Database interactions)
  - `postgresql` (PostgreSQL JDBC Driver - runtime)
  - `lombok` (Boilerplate reduction - getter/setter/builder logging annotation processing)
  - `spring-boot-starter-data-jpa-test` & `spring-boot-starter-webmvc-test` (Testing utilities)

### Database
- **Database Engine:** PostgreSQL
- **Connection Configuration:** Set in [application.properties](file:///e:/Coding%20proj/java/BillingBuddy/src/main/resources/application.properties)

---

## 📂 Directory Structure

Below is the directory structure layout, showing the recommended placement of the frontend next to the `src` folder.

```text
BillingBuddy/
├── .mvn/                        # Maven wrapper configuration
├── src/                         # Backend Source Code (Java/Spring Boot)
│   ├── main/
│   │   ├── java/
│   │   │   └── com/dakshin/billingbuddy/
│   │   │       └── BillingBuddyApplication.java  # Main App Entrypoint
│   │   └── resources/
│   │       ├── static/          # Static assets (production frontend builds can be placed here)
│   │       ├── templates/       # HTML templates if rendering server-side
│   │       └── application.properties  # Spring Boot Configuration
│   └── test/
│       └── java/
│           └── com/dakshin/billingbuddy/
│               └── BillingBuddyApplicationTests.java
├── frontend/                     # [RECOMMENDED] Frontend SPA (React, Vite, Next.js, etc.)
│   ├── src/                     # React/Vue/Svelte components
│   ├── package.json             # Frontend package manager config
│   ├── vite.config.js / next.config.js
│   └── node_modules/
├── pom.xml                      # Maven Project Object Model (dependencies & plugins)
├── mvnw                         # Unix Maven Wrapper script
├── mvnw.cmd                     # Windows Maven Wrapper script
└── context.md                   # This Context reference file
```

---

## 🖥️ Frontend Architecture Recommendation

Yes, you can and **should** start the frontend inside a dedicated subdirectory (e.g. `frontend/` or `client/`) directly under the `BillingBuddy` root folder, right next to `src/`.

### Advantages of this structure:
1. **Separation of Concerns:** Keeps frontend dependencies (`package.json`, Node.js configurations, `node_modules`, framework files) completely isolated from backend Java files.
2. **Unified Version Control:** Both frontend and backend live in the same Git repository, making it easy to track API and UI changes in a single commit or branch.
3. **Independent Port Run & Proxying:** 
   - During development, run the Spring Boot backend on one port (e.g., `8080`) and the frontend on another (e.g., `5173` via Vite or `3000` via Next.js).
   - Use a dev-server proxy in the frontend framework configuration to route `/api/*` requests to the backend server.
4. **Simple Deployment Pipeline:** You can configure the `frontend-maven-plugin` in `pom.xml` to automatically build the frontend during Maven packaging and copy the production files into `src/main/resources/static` so that the backend JAR hosts the entire fullstack app.

### Initializing the Frontend
To start a React or Next.js application, navigate to the `BillingBuddy/` root folder and run:

**For Vite + React:**
```powershell
npm create vite@latest frontend -- --template react-ts # or react for vanilla JS
```

**For Next.js:**
```powershell
npx create-next-app@latest frontend
```

---

## 🚀 Common Commands

### Backend Commands (from root folder)
* **Compile project:**
  ```powershell
  ./mvnw clean compile
  ```
* **Run application:**
  ```powershell
  ./mvnw spring-boot:run
  ```
* **Run tests:**
  ```powershell
  ./mvnw test
  ```
* **Package into a JAR file:**
  ```powershell
  ./mvnw clean package
  ```

---

## 🤖 Guidelines for AI Agents
- **Java Features:** Utilize modern Java 21 features where applicable (e.g., Record classes, Pattern matching, Text blocks, Sequenced collections, Virtual Threads).
- **Lombok Usage:** Leverage Lombok annotations (`@Data`, `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`, `@Slf4j`) to keep model classes clean. Make sure any IDE plugin/annotation processing is enabled.
- **API Design:** Build RESTful APIs under `/api/v1/` paths so they do not conflict with static resource routing. Always use proper HTTP status codes.
- **Error Handling:** Implement a global exception handler (`@ControllerAdvice` or `@RestControllerAdvice`) to return clean JSON error responses.
- **Database Mapping:** Ensure JPA entity mappings follow proper relationships and naming conventions (e.g., snake_case in Database columns, camelCase in Java variables).
