# Stage Tour paths

Optimal Stage Power paths for every Stage Tour song (Lead, Groove, Arcade 4-Lane, Arcade 5-Lane, all difficulties), served at https://st.rhythmmoth.lol (Cloudflare Workers static assets).

Everything in `data/` and `paths/` is pre-generated. No chart or audio files are in this repo.

## Regenerating

Needs Windows, Python with Pillow, the Stage Tour build of CHOpt and the decrypted songs folder.

```
py tools/build.py --src <songs folder> --chopt <path to chopt.exe>
py tools/test_build.py
npx wrangler@4 deploy
```

`wrangler deploy` uploads only the site files (see `.assetsignore`) and serves them at `st.rhythmmoth.lol` (see `wrangler.jsonc`).

Tutorial charts (`tut_*`) and `calibration_track` are skipped. The build stops if any chart or audio file ends up in the repo.

Unofficial fan project, not affiliated with the makers of Stage Tour.
