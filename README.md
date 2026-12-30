# Peyjabankinn

Tippleikur fyrir stórmót í handbolta. Bakendinn er Django með Postgres og framendinn React með Vite.

## Keyra á eigin vél

Búðu til `.env` í rótinni:

```
POSTGRES_DB=peyjabankinn
POSTGRES_USER=...
POSTGRES_PASSWORD=...
HIGHLIGHTLY_API_KEY=...   # má sleppa, þá er slökkt á livescore
```

```
docker compose up -d --build
docker compose exec api python manage.py migrate
docker compose exec api python manage.py import_competition data/worlds_2027
```

Appið er á http://localhost:5173. Prófanir: `docker compose exec api python manage.py test`

## Innskráning með Google og bottavörn

Hvort tveggja er valkvætt og birtist ekki fyrr en lyklarnir eru komnir í `.env`:

```
GOOGLE_CLIENT_ID=...       # endar á .apps.googleusercontent.com
TURNSTILE_SITE_KEY=...
TURNSTILE_SECRET_KEY=...   # leynilegur
```

- **Google:** Búðu til „OAuth client ID“ af gerðinni „Web application“ í [Google Cloud Console](https://console.cloud.google.com/auth/clients). Undir „Authorized JavaScript origins“ þurfa að vera `https://peyjabanki.com`, `https://www.peyjabanki.com`, `http://localhost` og `http://localhost:5173`. Ýttu svo á „Publish app“ undir „Audience“. Það þarf ekkert „client secret“.
- **Bottavörn:** Búðu til „widget“ í [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) fyrir `peyjabanki.com`. Til að prófa á eigin vél má nota [prófunarlyklana](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

Þeir sem eru þegar með notanda með sama netfang slá lykilorðið sitt inn einu sinni til að tengja hann við Google.

## Livescore

Þjónustan `livescore` sækir stöðu og úrslit frá [Highlightly](https://highlightly.net/handball-api) á meðan leikir eru í gangi.

- Staðan birtist á leiknum en gefur engin stig fyrr en honum er lokið.
- Úrslit sem admin hefur skráð haldast óbreytt.
- Admin skráir úrslit leikja sem fara í framlengingu eða vítakeppni.
- Ókeypis áskrift er 100 fyrirspurnir á dag og þjónustan dreifir þeim yfir leikina.

Mótið þarf að tengja einu sinni við deild hjá Highlightly. HM karla er númer 130987:

```
docker compose exec livescore python manage.py update_scores --league 130987
```

`--league` tengir alltaf nýjasta mótið. Númer annarra móta finnast með `--find`, til dæmis `--find "World Championship"`.
Skipanirnar þarf að keyra í `livescore`, því `api` fær ekki lykilinn.

## Todo: livescore á servernum fyrir HM 2027 (hefst 13. janúar)

- [ ] Setja `HIGHLIGHTLY_API_KEY` í `.env` á servernum
- [ ] Uppfæra `docker-compose.prod.yml` á servernum, því deploy sækir hana ekki
- [ ] Sameina breytingarnar við `main`, sem setur þær sjálfkrafa í loftið
- [ ] Tengja mótið: `docker-compose -f docker-compose.prod.yml exec livescore python manage.py update_scores --league 130987`
- [ ] Skoða `docker-compose -f docker-compose.prod.yml logs livescore` þegar fyrsti leikurinn er byrjaður
- [ ] Athuga hvort nöfn Angóla, Færeyja, Grikklands og Tyrklands passa. Ef lið þekkist ekki stendur „not found in the API“ í loggnum og nafninu er bætt við `TEAM_NAMES` í `backend/api/livescore.py`

## Todo: innskráning á servernum

- [ ] Setja `GOOGLE_CLIENT_ID`, `TURNSTILE_SITE_KEY` og `TURNSTILE_SECRET_KEY` í `.env` á servernum
- [ ] Uppfæra `docker-compose.prod.yml` á servernum, því deploy sækir hana ekki
