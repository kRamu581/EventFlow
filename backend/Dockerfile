# ==============================================================================
# EventFlow Backend Dockerfile (Multi-stage build)
# Java 21 / Spring Boot 3.3.5
# ==============================================================================

# Stage 1: Build the application artifact
FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /workspace

# Cache dependencies
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy source code and package JAR
COPY src ./src
RUN mvn clean package -DskipTests -B

# Stage 2: Production runtime image
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Install curl for container health check
RUN apk add --no-cache curl

# Create non-root system user for security
RUN addgroup -S eventflow && adduser -S eventflow -G eventflow
USER eventflow:eventflow

# Copy compiled JAR from builder stage
COPY --from=builder --chown=eventflow:eventflow /workspace/target/*.jar app.jar

# Container configuration
ENV SERVER_PORT=8080
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75.0 -XX:+UseG1GC -Djava.security.egd=file:/dev/./urandom"

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
