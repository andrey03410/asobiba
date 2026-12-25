-- One player token may hold several seats of a lobby; every seat keeps its own key.
DROP INDEX "LobbyMember_lobbyId_botControllerId_key";
CREATE INDEX "LobbyMember_botControllerId_idx" ON "LobbyMember"("botControllerId");
