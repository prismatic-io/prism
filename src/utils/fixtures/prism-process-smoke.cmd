@echo off
node -e "process.stdout.write(JSON.stringify(process.argv.slice(1)))" -- %*
