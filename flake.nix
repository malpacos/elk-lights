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
      });

      devShells = forAll (pkgs: {
        default = pkgs.mkShell {
          packages = [ (pkgs.python3.withPackages (ps: [ ps.bleak ])) ];
        };
      });
    };
}
