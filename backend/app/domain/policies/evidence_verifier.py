import re


def normalize(value: str):
    return re.sub(r"\s+", " ", value.strip().lower().translate(str.maketrans("’ʻ‘ʼ", "''''")))


def verify_evidence(result: dict, *, mode: str, action: str, material: str, answers: list[tuple[str, str]]):
    answer_quotes = [(turn_id, normalize(text)) for turn_id, text in reversed(answers)]
    material = normalize(material)
    if action == "finish" and mode != "general" and not answers:
        result["message"] = "Bu mashqda hali mustaqil javob tekshirilmadi. Bitta misolni o‘z so‘zingiz bilan tushuntirib ko‘ring."
    for observation in result["observations"]:
        quote = normalize(observation["quote"])
        source = normalize(observation["sourceQuote"])
        answer = next((item for item in answer_quotes if len(quote) >= 5 and quote in item[1]), None)
        has_source = len(source) >= 5 and source in material and source != quote
        if not answer or (observation["status"] == "contradiction" and not has_source):
            if observation["status"] != "unchecked":
                observation["reason"] = "Bu xulosa uchun tekshiriladigan dalil yetarli emas."
            observation["status"] = "unchecked"
        if answer and answer[0]:
            observation["turnId"] = answer[0]
        if not answer:
            observation["quote"] = ""
        if not has_source:
            observation["sourceQuote"] = ""
    return result
