/**
 * Browser WebRTC client for Gemini Live Interactions (`gemini-live-1` on v1beta)
 * using interaction-scoped ephemeral auth tokens (`auth_tokens/...`) minted by
 * our server route `/api/live/session` so GEMINI_API_KEY never touches the client.
 */

export interface LiveVoiceCallbacks {
  onStatus: (status: "connecting" | "connected" | "ended" | "error", detail?: string) => void;
  onTranscript: (source: "user" | "model", text: string) => void;
}

export class GeminiLiveWebRTCClient {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private localStream: MediaStream | null = null;
  private audioEl: HTMLAudioElement | null = null;

  async connect(
    sessionInfo: {
      interactionId: string;
      authToken: string;
      webrtcEndpoint: string;
    },
    callbacks: LiveVoiceCallbacks
  ): Promise<void> {
    callbacks.onStatus("connecting", "Opening live voice portal...");

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const pc = new RTCPeerConnection();
      this.pc = pc;

      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }

      const audioEl = document.createElement("audio");
      audioEl.autoplay = true;
      this.audioEl = audioEl;

      pc.ontrack = (event) => {
        if (event.streams[0]) {
          audioEl.srcObject = event.streams[0];
          audioEl.play().catch(() => {});
        }
      };

      const dc = pc.createDataChannel("events");
      this.dc = dc;

      dc.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            event_type?: string;
            source?: "user" | "model";
            text?: string;
            delta?: { text?: string };
          };
          if (
            msg.event_type === "output.transcript.delta" ||
            msg.event_type === "output.transcript.stop"
          ) {
            const text = msg.text || msg.delta?.text || "";
            if (text && msg.source) {
              callbacks.onTranscript(msg.source, text);
            }
          }
        } catch {
          // Ignore non-JSON control frames
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpUrl = `${sessionInfo.webrtcEndpoint}?auth_token=${encodeURIComponent(
        sessionInfo.authToken
      )}`;
      const res = await fetch(sdpUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": sessionInfo.authToken,
        },
        body: JSON.stringify({ offer_sdp: offer.sdp }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`WebRTC handshake failed (${res.status}): ${text.slice(0, 120)}`);
      }

      const data = (await res.json()) as { answer_sdp?: string };
      if (!data.answer_sdp) {
        throw new Error("Missing answer_sdp from Gemini Live server");
      }

      await pc.setRemoteDescription({ type: "answer", sdp: data.answer_sdp });
      callbacks.onStatus("connected", "Live voice active — just speak naturally!");
    } catch (err) {
      this.disconnect();
      callbacks.onStatus(
        "error",
        err instanceof Error ? err.message : "Could not connect live voice"
      );
    }
  }

  sendImmediateText(text: string): void {
    if (this.dc && this.dc.readyState === "open") {
      this.dc.send(
        JSON.stringify({
          event_type: "input",
          content: [{ type: "text", text }],
          mode: "immediate",
        })
      );
    }
  }

  setMuted(muted: boolean): void {
    this.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }

  disconnect(): void {
    if (this.dc && this.dc.readyState === "open") {
      try {
        this.dc.send(JSON.stringify({ event_type: "interaction.complete" }));
      } catch {
        // ignore
      }
      this.dc.close();
    }
    this.dc = null;
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.audioEl) {
      this.audioEl.srcObject = null;
      this.audioEl = null;
    }
  }
}
