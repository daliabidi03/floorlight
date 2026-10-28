package tn.esprit.floorlight.gateway.support;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Faux service qui ferme une connexion restée inactive trop longtemps, comme uvicorn à la fin de
 * son délai de maintien (« keep-alive »). Il rend la course déterministe : une requête qui arrive
 * sur une connexion inactive depuis plus de {@code keepAlive} trouve la connexion fermée, sans
 * réponse. C'est ce que voit le gateway quand il réutilise une connexion au moment où le service
 * la ferme (« Connection has been closed BEFORE response », constaté le 28/10/2026).
 */
public final class IdleClosingUpstream implements AutoCloseable {

    private static final String RESPONSE = "HTTP/1.1 200 OK\r\n"
            + "Content-Type: application/json\r\n"
            + "Content-Length: 15\r\n"
            + "\r\n"
            + "{\"status\":\"UP\"}";

    private final ServerSocket serverSocket;
    private final Duration keepAlive;
    private final ExecutorService executor = Executors.newCachedThreadPool();
    private final AtomicInteger openedConnections = new AtomicInteger();
    private final AtomicInteger requestsClosedWithoutResponse = new AtomicInteger();

    private IdleClosingUpstream(Duration keepAlive) throws IOException {
        this.keepAlive = keepAlive;
        this.serverSocket = new ServerSocket(0, 50, InetAddress.getByName(FakeServices.LOOPBACK));
        executor.submit(this::acceptConnections);
    }

    public static IdleClosingUpstream start(Duration keepAlive) {
        try {
            return new IdleClosingUpstream(keepAlive);
        } catch (IOException exception) {
            throw new IllegalStateException("Faux service impossible à démarrer", exception);
        }
    }

    public String url() {
        return "http://" + FakeServices.LOOPBACK + ":" + serverSocket.getLocalPort();
    }

    public int openedConnections() {
        return openedConnections.get();
    }

    public int requestsClosedWithoutResponse() {
        return requestsClosedWithoutResponse.get();
    }

    private void acceptConnections() {
        while (!serverSocket.isClosed()) {
            try {
                Socket socket = serverSocket.accept();
                openedConnections.incrementAndGet();
                executor.submit(() -> serve(socket));
            } catch (IOException closed) {
                return;
            }
        }
    }

    private void serve(Socket socket) {
        try (socket) {
            InputStream input = socket.getInputStream();
            OutputStream output = socket.getOutputStream();
            long lastActivityNanos = System.nanoTime();
            while (readRequestHead(input)) {
                if (System.nanoTime() - lastActivityNanos >= keepAlive.toNanos()) {
                    requestsClosedWithoutResponse.incrementAndGet();
                    return;
                }
                output.write(RESPONSE.getBytes(StandardCharsets.US_ASCII));
                output.flush();
                lastActivityNanos = System.nanoTime();
            }
        } catch (IOException connectionLost) {
            // Connexion fermée par le gateway : rien à faire de plus pour ce faux service.
            return;
        }
    }

    /** Lit l'en-tête d'une requête (sans corps) ; faux si la connexion est fermée. */
    private static boolean readRequestHead(InputStream input) throws IOException {
        int matched = 0;
        byte[] endOfHead = "\r\n\r\n".getBytes(StandardCharsets.US_ASCII);
        int next;
        while ((next = input.read()) != -1) {
            matched = next == endOfHead[matched] ? matched + 1 : (next == endOfHead[0] ? 1 : 0);
            if (matched == endOfHead.length) {
                return true;
            }
        }
        return false;
    }

    @Override
    public void close() {
        try {
            serverSocket.close();
        } catch (IOException alreadyClosed) {
            // Déjà fermé : l'objectif est atteint.
            return;
        } finally {
            executor.shutdownNow();
        }
    }
}
