// Never forward an upstream body. Only finite usage counters and costs leave the service.
export function usageFor(data,provider,model,env){
    const raw=data.usage||data.usageMetadata||{};
    const input=raw.input_tokens??raw.prompt_tokens??raw.promptTokenCount??data.prompt_eval_count;
    const output=raw.output_tokens??raw.completion_tokens??raw.candidatesTokenCount??data.eval_count;
    const valid=n=>Number.isSafeInteger(n)&&n>=0;
    const total=raw.total_tokens??raw.totalTokenCount??(valid(input)&&valid(output)?input+output:undefined);
    if(!valid(total))return;
    const usage={tokens:total};
    if(Number.isFinite(raw.cost)&&raw.cost>=0)usage.usd=raw.cost;
    else if(env.AI_PRICES_USD_PER_MILLION&&valid(input)&&valid(output)){
        try{
            const rates=JSON.parse(env.AI_PRICES_USD_PER_MILLION)[provider+'/'+model];
            if(rates&&[rates.input,rates.output].every(v=>Number.isFinite(v)&&v>=0)){
                const cached=raw.input_tokens_details?.cached_tokens;
                const discount=valid(cached)&&cached<=input&&Number.isFinite(rates.cached)&&rates.cached>=0?
                    cached*(rates.input-rates.cached):0;
                usage.usd=(input*rates.input+Math.max(output,total-input)*rates.output-discount)/1e6;
            }
        }catch{/* Omit estimates without a valid price table. */}
    }
    return usage;
}
