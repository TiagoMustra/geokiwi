-- Municipal all-time competition. No changes to existing profile or Daily tables.
begin;
create table public.municipal_names (
  code text primary key, accepted text[] not null
);
alter table public.municipal_names enable row level security;
revoke all on public.municipal_names from public, anon, authenticated;
insert into public.municipal_names(code,accepted) values
('1401',array['abrantes']),
('0901',array['aguiardabeira']),
('0701',array['alandroal']),
('0102',array['albergariaavelha']),
('0801',array['albufeira']),
('1402',array['alcanena']),
('1001',array['alcobaca']),
('1502',array['alcochete']),
('0802',array['alcoutim']),
('1501',array['alcacerdosal']),
('1101',array['alenquer']),
('0401',array['alfandegadafe']),
('1701',array['alijo']),
('0803',array['aljezur']),
('0201',array['aljustrel']),
('1503',array['almada']),
('0902',array['almeida']),
('1403',array['almeirim']),
('0202',array['almodovar']),
('1404',array['alpiarca']),
('1201',array['alterdochao']),
('1002',array['alvaiazere']),
('0203',array['alvito']),
('1115',array['amadora']),
('1301',array['amarante']),
('0301',array['amares']),
('0103',array['anadia']),
('4301',array['angradoheroismo']),
('1003',array['ansiao']),
('1601',array['arcosdevaldevez']),
('0601',array['arganil']),
('1801',array['armamar']),
('0104',array['arouca']),
('0702',array['arraiolos']),
('1202',array['arronches']),
('1102',array['arrudadosvinhos']),
('0105',array['aveiro']),
('1203',array['avis']),
('1103',array['azambuja']),
('1302',array['baiao']),
('0302',array['barcelos']),
('0204',array['barrancos']),
('1504',array['barreiro']),
('1004',array['batalha']),
('0205',array['beja']),
('0501',array['belmonte']),
('1405',array['benavente']),
('1005',array['bombarral']),
('0703',array['borba']),
('1702',array['boticas']),
('0303',array['braga']),
('0402',array['braganca']),
('0304',array['cabeceirasdebasto']),
('1104',array['cadaval']),
('1006',array['caldasdarainha']),
('3101',array['calheta']),
('4501',array['calhetadesjorge']),
('1602',array['caminha']),
('1204',array['campomaior']),
('0602',array['cantanhede']),
('0403',array['carrazedadeansiaes']),
('1802',array['carregaldosal']),
('1406',array['cartaxo']),
('1105',array['cascais']),
('1007',array['castanheiradepera']),
('0502',array['castelobranco']),
('0106',array['castelodepaiva']),
('1205',array['castelodevide']),
('1803',array['castrodaire']),
('0804',array['castromarim']),
('0206',array['castroverde']),
('0903',array['celoricodabeira']),
('0305',array['celoricodebasto']),
('1407',array['chamusca']),
('1703',array['chaves']),
('1804',array['cinfaes']),
('0603',array['coimbra']),
('0604',array['condeixaanova']),
('1408',array['constancia']),
('1409',array['coruche']),
('4901',array['corvo']),
('0503',array['covilha']),
('1206',array['crato']),
('0207',array['cuba']),
('3102',array['camaradelobos']),
('1207',array['elvas']),
('1410',array['entroncamento']),
('0107',array['espinho']),
('0306',array['esposende']),
('0108',array['estarreja']),
('0704',array['estremoz']),
('0307',array['fafe']),
('0805',array['faro']),
('1303',array['felgueiras']),
('0208',array['ferreiradoalentejo']),
('1411',array['ferreiradozezere']),
('0605',array['figueiradafoz']),
('0904',array['figueiradecastelorodrigo']),
('1008',array['figueirodosvinhos']),
('0905',array['fornosdealgodres']),
('0404',array['freixodeespadaacinta']),
('1208',array['fronteira']),
('3103',array['funchal']),
('0504',array['fundao']),
('1209',array['gaviao']),
('1412',array['golega']),
('1304',array['gondomar']),
('0906',array['gouveia']),
('1505',array['grandola']),
('0907',array['guarda']),
('0308',array['guimaraes']),
('0606',array['gois']),
('4701',array['horta']),
('0505',array['idanhaanova']),
('0806',array['lagoafaro','lagoa']),
('4201',array['lagoasaomiguel','lagoa']),
('0807',array['lagos']),
('4801',array['lajesdasflores']),
('4601',array['lajesdopico']),
('1805',array['lamego']),
('1009',array['leiria']),
('1106',array['lisboa']),
('0808',array['loule']),
('1107',array['loures']),
('1108',array['lourinha']),
('1305',array['lousada']),
('0607',array['lousa']),
('0405',array['macedodecavaleiros']),
('3104',array['machico']),
('4602',array['madalena']),
('1109',array['mafra']),
('1306',array['maia']),
('1806',array['mangualde']),
('0908',array['manteigas']),
('1307',array['marcodecanaveses']),
('1010',array['marinhagrande']),
('1210',array['marvao']),
('1308',array['matosinhos']),
('1413',array['macao']),
('0111',array['mealhada']),
('1603',array['melgaco']),
('1704',array['mesaofrio']),
('0608',array['mira']),
('0609',array['mirandadocorvo']),
('0406',array['mirandadodouro']),
('0407',array['mirandela']),
('0408',array['mogadouro']),
('1807',array['moimentadabeira']),
('1506',array['moita']),
('0809',array['monchique']),
('1705',array['mondimdebasto']),
('1211',array['monforte']),
('1706',array['montalegre']),
('0706',array['montemoronovo']),
('0610',array['montemorovelho']),
('1507',array['montijo']),
('1604',array['moncao']),
('0707',array['mora']),
('1808',array['mortagua']),
('0210',array['moura']),
('0708',array['mourao']),
('0112',array['murtosa']),
('1707',array['murca']),
('0209',array['mertola']),
('0909',array['meda']),
('1011',array['nazare']),
('1809',array['nelas']),
('1212',array['nisa']),
('4202',array['nordeste']),
('0211',array['odemira']),
('1116',array['odivelas']),
('1110',array['oeiras']),
('0506',array['oleiros']),
('0810',array['olhao']),
('0113',array['oliveiradeazemeis']),
('1810',array['oliveiradefrades']),
('0114',array['oliveiradobairro']),
('0611',array['oliveiradohospital']),
('0212',array['ourique']),
('1421',array['ourem']),
('0115',array['ovar']),
('1508',array['palmela']),
('0612',array['pampilhosadaserra']),
('1310',array['paredes']),
('1605',array['paredesdecoura']),
('1309',array['pacosdeferreira']),
('1013',array['pedrogaogrande']),
('0613',array['penacova']),
('1311',array['penafiel']),
('1811',array['penalvadocastelo']),
('0507',array['penamacor']),
('1812',array['penedono']),
('0614',array['penela']),
('1014',array['peniche']),
('1708',array['pesodaregua']),
('0910',array['pinhel']),
('1015',array['pombal']),
('4203',array['pontadelgada']),
('3105',array['pontadosol']),
('1606',array['pontedabarca']),
('1607',array['pontedelima']),
('1213',array['pontedesor']),
('1214',array['portalegre']),
('0709',array['portel']),
('0811',array['portimao']),
('1312',array['porto']),
('1016',array['portodemos']),
('3106',array['portomoniz']),
('3201',array['portosanto']),
('4204',array['povoacao']),
('4302',array['praiadavitoria']),
('0508',array['proencaanova']),
('0309',array['povoadelanhoso']),
('1313',array['povoadevarzim']),
('0710',array['redondo']),
('0711',array['reguengosdemonsaraz']),
('1813',array['resende']),
('3107',array['ribeirabrava']),
('1709',array['ribeiradepena']),
('4205',array['ribeiragrande']),
('1414',array['riomaior']),
('1710',array['sabrosa']),
('0911',array['sabugal']),
('1415',array['salvaterrademagos']),
('1814',array['santacombadao']),
('3108',array['santacruz']),
('4401',array['santacruzdagraciosa']),
('4802',array['santacruzdasflores']),
('0109',array['santamariadafeira']),
('1711',array['santamartadepenaguiao']),
('3109',array['santana']),
('1416',array['santarem']),
('1509',array['santiagodocacem']),
('1314',array['santotirso']),
('1417',array['sardoal']),
('0912',array['seia']),
('1510',array['seixal']),
('1818',array['sernancelhe']),
('0213',array['serpa']),
('0509',array['serta']),
('1511',array['sesimbra']),
('1512',array['setubal']),
('0117',array['severdovouga']),
('0813',array['silves']),
('1513',array['sines']),
('1111',array['sintra']),
('1112',array['sobraldemonteagraco']),
('0615',array['soure']),
('1215',array['sousel']),
('1817',array['satao']),
('0812',array['saobrasdealportel']),
('0116',array['saojoaodamadeira']),
('1815',array['saojoaodapesqueira']),
('1816',array['saopedrodosul']),
('4603',array['saoroquedopico']),
('3110',array['saovicente']),
('1819',array['tabuaco']),
('1820',array['tarouca']),
('0814',array['tavira']),
('0310',array['terrasdebouro']),
('1418',array['tomar']),
('1821',array['tondela']),
('0409',array['torredemoncorvo']),
('1419',array['torresnovas']),
('1113',array['torresvedras']),
('0913',array['trancoso']),
('1318',array['trofa']),
('0616',array['tabua']),
('0118',array['vagos']),
('0119',array['valedecambra']),
('1608',array['valenca']),
('1315',array['valongo']),
('1712',array['valpacos']),
('4502',array['velas']),
('0712',array['vendasnovas']),
('0713',array['vianadoalentejo']),
('1609',array['vianadocastelo']),
('0214',array['vidigueira']),
('0311',array['vieiradominho']),
('0510',array['viladerei']),
('0815',array['viladobispo']),
('1316',array['viladoconde']),
('4101',array['viladoporto']),
('0410',array['vilaflor']),
('1114',array['vilafrancadexira']),
('4206',array['vilafrancadocampo']),
('1420',array['vilanovadabarquinha']),
('1610',array['vilanovadecerveira']),
('0312',array['vilanovadefamalicao']),
('0914',array['vilanovadefozcoa']),
('1317',array['vilanovadegaia']),
('1822',array['vilanovadepaiva']),
('0617',array['vilanovadepoiares']),
('1713',array['vilapoucadeaguiar']),
('1714',array['vilareal']),
('0816',array['vilarealdesantoantonio']),
('0511',array['vilavelhaderodao']),
('0313',array['vilaverde']),
('0714',array['vilavicosa']),
('0411',array['vimioso']),
('0412',array['vinhais']),
('1823',array['viseu']),
('0314',array['vizela']),
('1824',array['vouzela']),
('0101',array['agueda']),
('0705',array['evora']),
('0110',array['ilhavo']),
('1012',array['obidos']);
create table public.municipal_runs (
  player uuid primary key references auth.users on delete cascade,
  token uuid not null default gen_random_uuid(), typed boolean not null,
  queue text[] not null check (cardinality(queue)=308),
  replies text[] not null default '{}', hits int not null default 0,
  started timestamptz not null, seen timestamptz not null, receipt jsonb
);
create table public.municipal_bests (
  player uuid references auth.users on delete cascade, typed boolean not null,
  hits int not null check (hits between 0 and 308), elapsed_ms int not null check(elapsed_ms>0),
  frame text not null, achieved timestamptz not null,
  primary key (player,typed)
);
alter table public.municipal_runs enable row level security;
alter table public.municipal_bests enable row level security;
revoke all on public.municipal_runs, public.municipal_bests from public, anon, authenticated;
create index municipal_standings on public.municipal_bests(typed,hits desc,elapsed_ms,achieved);

create function public.municipal_board(p_typed boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  with standings as (
    select row_number() over(order by b.hits desc,b.elapsed_ms,b.achieved,b.player) as position,
      p.display_name,b.frame,b.hits,b.elapsed_ms,coalesce(b.player=auth.uid(),false) as is_you
    from public.municipal_bests b join public.profiles p on b.player=p.id where b.typed=p_typed
  )
  select coalesce(jsonb_agg(to_jsonb(s) order by position),'[]'::jsonb)
  from standings s where position<=100 or is_you
$$;
revoke all on function public.municipal_board(boolean) from public;
grant execute on function public.municipal_board(boolean) to anon,authenticated;

create function public.municipal_race(p_action text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  r public.municipal_runs;
  prev public.municipal_bests;
  t timestamptz;
  n int;
  reply text;
  ok boolean;
  elapsed int;
  better boolean;
  result jsonb;
begin
  if uid is null or not exists(select 1 from public.profiles where id=uid) then raise exception 'profile_required'; end if;
  if p_action='start' then
    insert into public.municipal_runs(player,typed,queue,started,seen)
      values(uid,(p_data->>'typed')::boolean,array(select code from public.municipal_names order by random()),clock_timestamp(),clock_timestamp())
      on conflict (player) do update set token=excluded.token,typed=excluded.typed,queue=excluded.queue,
        replies='{}',hits=0,started=excluded.started,seen=excluded.seen,receipt=null
      returning * into r;
    return jsonb_build_object('token',r.token,'queue',r.queue);
  end if;
  select * into r from public.municipal_runs where player=uid and token=(p_data->>'token')::uuid for update;
  if not found then raise exception 'invalid_run'; end if;
  t:=clock_timestamp();
  if r.receipt is not null then return r.receipt; end if;
  if p_action='stop' then
    delete from public.municipal_runs where player=uid;
    return '{}'::jsonb;
  end if;
  if t-r.seen>interval '45 seconds' or t-r.started>interval '3 hours' then raise exception 'expired_run'; end if;
  if p_action='pulse' then
    update public.municipal_runs set seen=t where player=uid;
    return '{}'::jsonb;
  end if;
  n:=(p_data->>'index')::int;
  reply:=p_data->>'answer';
  if p_action is distinct from 'answer' or n is null or n not between 0 and 307 or reply is null or length(reply)>200 then raise exception 'invalid_answer'; end if;
  if n<cardinality(r.replies) and reply=r.replies[n+1] then return '{}'::jsonb; end if;
  if n<>cardinality(r.replies) or t-r.started<n*interval '300 milliseconds' then raise exception 'invalid_order'; end if;
  if r.typed then
    select reply=any(accepted) into ok from public.municipal_names where code=r.queue[n+1];
  else
    ok:=reply=r.queue[n+1];
  end if;
  r.hits:=r.hits+case when ok then 1 else 0 end;
  if n=307 then
    elapsed:=floor(extract(epoch from (t-r.started))*1000);
    select * into prev from public.municipal_bests where player=uid and typed=r.typed;
    better:=prev.player is null or r.hits>prev.hits or (r.hits=prev.hits and elapsed<prev.elapsed_ms);
    if better then
      insert into public.municipal_bests values(uid,r.typed,r.hits,elapsed,left(coalesce(p_data->>'frame','plain'),24),t)
      on conflict(player,typed) do update set hits=excluded.hits,elapsed_ms=excluded.elapsed_ms,frame=excluded.frame,achieved=t;
    end if;
    result:=jsonb_build_object('hits',r.hits,'elapsed_ms',elapsed,'record',better,
      'gain',case when better and prev.hits=r.hits then prev.elapsed_ms-elapsed end,
      'position',(select entry->'position' from jsonb_array_elements(public.municipal_board(r.typed)) entry where (entry->>'is_you')::boolean));
  end if;
  update public.municipal_runs set replies=array_append(r.replies,reply),hits=r.hits,seen=t,receipt=result where player=uid;
  return coalesce(result,'{}'::jsonb);
end $$;
revoke all on function public.municipal_race(text,jsonb) from public,anon;
grant execute on function public.municipal_race(text,jsonb) to authenticated;
commit;
