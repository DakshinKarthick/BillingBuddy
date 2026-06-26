FROM ubuntu:24.04

# Prevent interactive prompts during apt install
ENV DEBIAN_FRONTEND=noninteractive

# Update and install all required dependencies for Tauri v2
RUN apt-get update && apt-get install -y \
    curl \
    wget \
    build-essential \
    libwebkit2gtk-4.1-dev \
    libgtk-3-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev \
    libssl-dev \
    pkg-config \
    clang \
    llvm \
    fuse \
    libfuse2t64 \
    file \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js (v20 LTS)
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && \
    apt-get install -y nodejs

# Install Rust
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
ENV PATH="/root/.cargo/bin:${PATH}"

# Fix for linuxdeploy in Docker (AppImage creation)
ENV APPIMAGE_EXTRACT_AND_RUN=1

WORKDIR /app

# Copy package files first to cache node_modules
COPY package.json package-lock.json ./
RUN npm install

# Copy all the rest
COPY . .

# Build Tauri app for Linux
CMD ["npm", "run", "tauri", "build"]
