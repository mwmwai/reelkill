import SwiftUI

struct ContentView: View {
    var body: some View {
        NavigationStack {
            List {
                Section {
                    Label("Safari only", systemImage: "safari")
                    Text("ReelKill hides Reels, Shorts, Stories and Explore **inside Safari**. It can't reach inside the TikTok or Instagram apps — Apple gives no API for that.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                }

                Section("Turn it on") {
                    step(1, "General", "Extensions", "ReelKill")
                    step(2, "Allow it for All Websites")
                    step(3, "Open instagram.com / tiktok.com / youtube.com in Safari")
                }

                Section("Configure") {
                    Text("Tap the ReelKill icon in Safari's address bar to toggle: Reels, Shorts, Stories, Explore, home feed, suggested posts, comments.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                }

                Section("Free-Apple-ID expiry") {
                    Text("Side-loaded builds die after 7 days. Re-run Sideloadly to refresh. A paid \$99/yr Apple Developer account removes this.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                }

                Section {
                    Button("Open App Settings") {
                        if let url = URL(string: UIApplication.openSettingsURLString) {
                            UIApplication.shared.open(url)
                        }
                    }
                }
            }
            .navigationTitle("ReelKill")
        }
    }

    private func step(_ n: Int, _ s: String, _ t: String, _ f: String, _ l: String) -> some View {
        HStack(alignment: .top) {
            Text("\(n).")
                .font(.body.monospacedDigit())
                .foregroundStyle(.secondary)
            VStack(alignment: .leading, spacing: 2) {
                Text("Settings \u{203A} **\(s)** \u{203A} **\(t)** \u{203A} **\(f)**")
            }
        }
        .font(.callout)
    }
}

#Preview {
    ContentView()
}