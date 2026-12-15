-- R7 Distribuidor - funções do painel admin (atômicas: produto + faixas na mesma transação)

-- p_dados: {id?, sku, categoria_id, marca, nome, slug, descricao, specs[], qtd_caixa, estoque, peso_g, status}
-- p_faixas: [{qtd_min, preco}, ...]  (obrigatório ter qtd_min = 1, o preço de varejo)
create or replace function public.admin_salvar_produto(p_dados jsonb, p_faixas jsonb)
returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
  v_id    bigint := nullif(p_dados->>'id', '')::bigint;
  v_marca smallint;
begin
  if not public.is_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  if jsonb_typeof(p_faixas) <> 'array'
     or not exists (select 1 from jsonb_array_elements(p_faixas) f where (f->>'qtd_min')::int = 1) then
    raise exception 'informe o preço de varejo (faixa de 1 unidade)' using errcode = 'P0001';
  end if;

  if nullif(trim(p_dados->>'marca'), '') is not null then
    insert into public.marcas (nome) values (trim(p_dados->>'marca'))
    on conflict (nome) do update set nome = excluded.nome returning id into v_marca;
  end if;

  if v_id is null then
    insert into public.produtos (sku, categoria_id, marca_id, nome, slug, descricao, specs, qtd_caixa, estoque, peso_g, status)
    values (p_dados->>'sku', (p_dados->>'categoria_id')::smallint, v_marca, p_dados->>'nome', p_dados->>'slug',
            nullif(p_dados->>'descricao', ''), coalesce(p_dados->'specs', '[]'::jsonb),
            (p_dados->>'qtd_caixa')::int, (p_dados->>'estoque')::int, nullif(p_dados->>'peso_g', '')::int,
            p_dados->>'status')
    returning id into v_id;
  else
    update public.produtos set
      sku = p_dados->>'sku', categoria_id = (p_dados->>'categoria_id')::smallint, marca_id = v_marca,
      nome = p_dados->>'nome', slug = p_dados->>'slug', descricao = nullif(p_dados->>'descricao', ''),
      specs = coalesce(p_dados->'specs', '[]'::jsonb), qtd_caixa = (p_dados->>'qtd_caixa')::int,
      estoque = (p_dados->>'estoque')::int, peso_g = nullif(p_dados->>'peso_g', '')::int, status = p_dados->>'status'
    where id = v_id;
    if not found then raise exception 'produto % não encontrado', v_id; end if;
  end if;

  delete from public.produto_precos where produto_id = v_id;
  insert into public.produto_precos (produto_id, qtd_min, preco)
  select v_id, (f->>'qtd_min')::int, (f->>'preco')::numeric from jsonb_array_elements(p_faixas) f;

  return v_id;
end $$;

-- Reordena mídias: recebe os ids na ordem desejada (o primeiro vira a capa).
create or replace function public.admin_ordenar_midias(p_produto_id bigint, p_ids bigint[])
returns void
language sql security invoker set search_path = '' as $$
  update public.produto_midias m set ordem = x.pos - 1
  from unnest(p_ids) with ordinality as x(id, pos)
  where m.id = x.id and m.produto_id = p_produto_id;
$$;

revoke execute on function public.admin_salvar_produto(jsonb, jsonb) from anon, public;
revoke execute on function public.admin_ordenar_midias(bigint, bigint[]) from anon, public;
grant execute on function public.admin_salvar_produto(jsonb, jsonb) to authenticated;
grant execute on function public.admin_ordenar_midias(bigint, bigint[]) to authenticated;
