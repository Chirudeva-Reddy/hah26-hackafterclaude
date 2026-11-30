import re

from .intelligence import tokens


def follow_up(decision, answer):
    if decision == "escalate" and re.search(r"\b(duty lead|escalat\w*|pag(?:e|ed|ing))\b", answer, re.I):
        return "Once you page the duty lead, who keeps ownership, and what should you verify before handing it over?"
    if re.search(r"\backnowledg\w*\b", answer, re.I):
        return "If the incoming engineer never acknowledges the handoff, who keeps ownership, and what mistake should the next engineer avoid?"
    excerpt = " ".join(answer.split())
    if len(excerpt) > 110:
        excerpt = excerpt[:110].rstrip() + "…"
    return f'You mentioned “{excerpt}”. When would you choose a different action, and what mistake should the next engineer avoid?'


def find_verified_passage(question, passages):
    terms = tokens(question)
    best_match = None
    best_overlap = 1
    for passage in passages:
        overlap = len(terms & tokens(passage.title + " " + passage.text))
        if overlap > best_overlap:
            best_match = passage
            best_overlap = overlap
    return best_match
