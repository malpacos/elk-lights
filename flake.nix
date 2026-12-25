{
  description = "Control ELK/MELK Bluetooth LED lights from Linux";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forAll = f: nixpkgs.lib.genAttrs systems (s: f nixpkgs.legacyPackages.${s});
    in
    {
      packages = forAll (pkgs: {
        default = pkgs.writeShellApplication {
          name = "elk-lights";
          runtimeInputs = [ (pkgs.python3.withPackages (ps: [ ps.bleak ])) ];
          text = ''exec python3 ${./elk_lights.py} "$@"'';
        };

        web = pkgs.writeShellApplication {
          name = "elk-lights-web";
          runtimeInputs = [ pkgs.python3 ];
          text = ''
            port="''${1:-8000}"
            echo "Open http://localhost:$port in Chrome. Press Ctrl+C to stop."
            exec python3 -m http.server "$port" --bind 127.0.0.1 --directory ${./web}
          '';
        };
      });

      devShells = forAll (pkgs: {
        default = pkgs.mkShell {
          packages = [ (pkgs.python3.withPackages (ps: [ ps.bleak ])) ];
        };
      });
    };
}
