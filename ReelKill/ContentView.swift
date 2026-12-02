import SwiftUI

struct ContentView: View {
    var body: some View {
        NavigationStack {
            List {
                Section("Safari only") {
                    Text("ReelKill hides Reels, Shorts, Stories and Explore **inside Safari**. It can't reach inside the TikTok or Instagram apps.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                }

                Section("Turn it on") {
                    step(1, "Settings › **General** › **Extensions** › **ReelKill**")
                    step(2, "Allow it for **All Websites**")
                    step(3, "Open instagram.com in Safari")
                }

                Section("Configure") {
                    Text("Tap the ReelKill icon in Safari's address bar to toggle: Reels, Shorts, Stories, Explore, home feed, suggested posts, comments.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                }

                Section("7-day expiry") {
                    Text("Side-loaded builds die after 7 days. Re-run Sideloudly to refresh. A paid $99/yr Apple Developer account removes this.")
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
}

private func step(_ n: Int, _ text: String) -> some View {
    HStack(alignment: .top) {
        Text("\(n).")
            .font(.body.monospacedDigit())
            .foregroundStyle(.secondary)
        Text(LocalizedStringKey(text))
            .font(.callout)
        Spacer(minLength: 0)
    }
}