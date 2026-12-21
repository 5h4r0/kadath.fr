# Image de kadath.fr, à partir de `pnpm build` (sortie standalone). Le build se fait
# sur le poste, jamais sur le VPS : il lui manquerait de la mémoire. Voir DEPLOY.md.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
# Moins de réserves de mémoire par fil d'exécution.
ENV MALLOC_ARENA_MAX=2
COPY --chown=node:node .next/standalone ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
