#!/usr/bin/env python3
"""Build the designed UNDP SGP workflow handbook from validated evidence."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable, Sequence

from PIL import Image
from docx import Document
from docx.enum.section import WD_ORIENT, WD_SECTION
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_EVIDENCE = ROOT / "docs" / "end-to-end-workflow-evidence.json"
DEFAULT_INTERNAL_MAP = ROOT / "docs" / "internal-system-capability-map.json"
DEFAULT_ASSETS = Path("/private/tmp/sgp-workflow-handbook/assets")
DEFAULT_OUTPUT = ROOT / "deliverables" / "SGP_UNDP_End_to_End_Workflow_Handbook_v1.0.docx"

NAVY = "0B2545"
BLUE = "1F4D78"
ACCENT = "2E74B5"
UNDP_BLUE = "0468B1"
BODY = "344054"
MUTED = "667085"
PALE = "EAF1F7"
PALER = "F5F9FC"
BORDER = "B8CAD9"
GREEN = "2E7D5B"
GREEN_FILL = "E6F4EF"
AMBER = "C17A18"
AMBER_FILL = "FDF0D5"
RED = "B54747"
RED_FILL = "FDECEC"
WHITE = "FFFFFF"
GOLD = "FFB81C"

PORTRAIT_WIDTH_DXA = 9360
LANDSCAPE_WIDTH_DXA = 12960
TABLE_INDENT_DXA = 120
CELL_MARGIN_DXA = {"top": 90, "bottom": 90, "start": 120, "end": 120}


GROUPS = [
    {
        "id": "I",
        "title": "Programme foundations and authority",
        "summary": (
            "Establish the governed country programme, canonical organizations, effective people and committee authority, "
            "reporting calendars and successor-programme decisions that make all later work traceable."
        ),
        "establishes": (
            "A trusted operating frame: one current programme version, resolvable institutional identities, effective authority, "
            "approved reporting rules and a human-governed transition assessment."
        ),
        "workflows": ["WF-011", "WF-017", "WF-018", "WF-019", "WF-030"],
    },
    {
        "id": "II",
        "title": "Intake, assessment and award",
        "summary": (
            "Move a proposal from initial receipt through a complete frozen application, independent review, safeguards treatment "
            "and an attested country-governance decision."
        ),
        "establishes": (
            "A defensible award package in which applicant identity, submitted evidence, reviewer independence, conflicts, quorum, "
            "minutes and the final outcome remain separately attributable."
        ),
        "workflows": ["WF-001", "WF-002", "WF-003", "WF-004", "WF-015"],
    },
    {
        "id": "III",
        "title": "Agreement, resources and delivery",
        "summary": (
            "Translate an approved decision into controlled allocations, an assured agreement, an annual work plan and an active "
            "grant with delivery, tranche, progress, risk and closure evidence."
        ),
        "establishes": (
            "A provenance-linked delivery envelope where amounts, authority, D17 agreement evidence, annual plans and grant status "
            "cannot be silently rewritten across organizational handoffs."
        ),
        "workflows": ["WF-013", "WF-026", "WF-028", "WF-005"],
    },
    {
        "id": "IV",
        "title": "Monitoring, results and data quality",
        "summary": (
            "Record consent-aware monitoring, validate country results, govern data-quality exceptions and apply protected "
            "corrections without erasing the original evidence."
        ),
        "establishes": (
            "A credible evidence chain from field observation through country validation, independent closure, governed waiver or "
            "correction, and downstream impact reconciliation."
        ),
        "workflows": ["WF-006", "WF-007", "WF-012", "WF-029"],
    },
    {
        "id": "V",
        "title": "Finance and authoritative data exchange",
        "summary": (
            "Receive authoritative source data, preserve source manifests and control totals, reconcile exceptions and explain grant "
            "finance differences before official use."
        ),
        "establishes": (
            "A bounded integration contract: local validation and reconciliation are implemented, while authoritative service "
            "identity, custody and UNDP source connections remain explicit production dependencies."
        ),
        "workflows": ["WF-027", "WF-014", "WF-016"],
    },
    {
        "id": "VI",
        "title": "Reporting, analytics and knowledge publication",
        "summary": (
            "Aggregate exact validated result versions into annual reporting, publish an official period with lineage, authorize "
            "scoped exports and govern knowledge, rights and AI/API publication decisions."
        ),
        "establishes": (
            "One reconciled reporting and knowledge chain with immutable source manifests, bounded public treatment, reproducible "
            "exports and clear publication responsibility."
        ),
        "workflows": ["WF-008", "WF-031", "WF-010", "WF-009"],
    },
    {
        "id": "VII",
        "title": "User support and platform stewardship",
        "summary": (
            "Support the people operating the system through account-scoped cases, role-aware learning, saved context, preference "
            "and evidence export, and read-oriented platform health inspection."
        ),
        "establishes": (
            "A focused operating layer that assists users and routes governed changes to their canonical owners without creating a "
            "duplicate administrative approval system."
        ),
        "workflows": ["WF-020", "WF-021", "WF-022", "WF-023", "WF-024"],
    },
    {
        "id": "VIII",
        "title": "Integrated lifecycle capstone",
        "summary": (
            "Demonstrate continuity across the full grant lifecycle, from programme readiness and intake through a closed grant, "
            "locked annual report and lineage-complete exports."
        ),
        "establishes": (
            "A composite proof that the specialized workflows connect coherently. WF-025 is not a duplicate workflow engine; it is "
            "the system-wide acceptance journey."
        ),
        "workflows": ["WF-025"],
    },
]


HANDOFF_LABELS = {
    "runtime-enforced": "Runtime enforced",
    "linked-read-model": "Linked read model",
    "mapped-local": "Mapped locally",
    "external-integration": "External integration",
}

HANDOFF_EXPLANATIONS = {
    "runtime-enforced": (
        "The target action re-resolves the exact upstream record, version or state and rejects an invalid handoff."
    ),
    "linked-read-model": (
        "The product resolves a governed relationship for context, selection or navigation without claiming an upstream-state gate."
    ),
    "mapped-local": (
        "Both records are modeled locally and the relationship describes intended product topology; automatic state coupling is not claimed."
    ),
    "external-integration": (
        "The handoff depends on an authoritative production connection or institutional source owner outside the bounded local reference."
    ),
}


ROLE_REFERENCE = [
    (
        "Programme Assistant",
        "Prepares and maintains country records, applications, evidence and assigned operational work.",
        "Country/programme assignment; workflow-specific delegation where required.",
    ),
    (
        "Reviewer",
        "Receives exact assigned frozen evidence, declares conflicts, performs independent review and assigned monitoring.",
        "Effective reviewer appointment, purpose-bound assignment and in-scope record linkage.",
    ),
    (
        "NSC member",
        "Exercises committee conflict, quorum and outcome authority and receives read-only annual-report oversight.",
        "Effective committee membership, voting status, non-recusal and decision-specific quorum.",
    ),
    (
        "National Coordinator",
        "Owns country validation, programme operation, award packaging, delivery oversight and country-level handoffs.",
        "Effective National Coordinator appointment within the active country programme.",
    ),
    (
        "CPMT",
        "Performs regional/global assurance, finance, allocation, data quality, reporting and publication controls.",
        "Effective CPMT assignment with function- and scope-specific authority; no blanket grant-content editing authority.",
    ),
    (
        "Platform Administrator",
        "Inspects platform health, access and audit, applies already-governed corrections and routes changes to business owners.",
        "Privileged platform assignment; business approval authority remains with the relevant workflow owner.",
    ),
]


COMMON_EXTERNAL_GATES = [
    "Enterprise identity, MFA and authoritative user directory",
    "Approved object storage, malware scanning and records retention",
    "Email, notification, service-desk and escalation delivery",
    "E-signature, finance and UNDP source integrations",
    "Authoritative migration sign-off and unavailable source-file disposition",
    "Production scheduler, workers and observability",
    "Institutional accessibility, localization, privacy, security and performance approval",
]


GLOSSARY = [
    ("AMR", "Annual Monitoring Report; the governed country reporting record and its reconciled output set."),
    ("CPMT", "Central Programme Management Team; regional/global programme and assurance functions."),
    ("D code", "One of the 31 governed document or business-package families, D01-D31."),
    ("Evidence gate", "The evidence, state, authority and scope conditions that must resolve before a governed action completes."),
    ("Frozen version", "An immutable record snapshot with a version identifier, checksum, links and authority evidence."),
    ("GMS", "Grant-management-system functions covering allocations, imports, work plans, QA, transitions and official reporting."),
    ("Handoff", "A defined relationship in which one workflow supplies, informs or technically gates another."),
    ("NC", "National Coordinator."),
    ("NSC", "National Steering Committee."),
    ("P code", "One of the 12 lifecycle phases, P00-P11."),
    ("RACI", "Responsible, Accountable, Consulted and Informed responsibility classification."),
    ("Record lineage", "The exact upstream records, versions, documents and checksums retained by a downstream outcome."),
    ("ST code", "One of the 21 stakeholder families and their independently meaningful authority roles."),
    ("Terminal outcome", "The persisted completion state proven by the workflow's acceptance evidence."),
    ("WF code", "Stable workflow identifier WF-001 through WF-031."),
]


def rgb(hex_value: str) -> RGBColor:
    return RGBColor.from_string(hex_value)


def humanize(value: str | None) -> str:
    if not value:
        return "Not applicable"
    return value.replace("_", " ").replace("-", " ").strip().capitalize()


def join_nonempty(items: Iterable[str], separator: str = "; ") -> str:
    return separator.join(str(item).strip() for item in items if str(item).strip())


def safe_bookmark_name(value: str) -> str:
    name = re.sub(r"[^A-Za-z0-9_]", "_", value)
    if not name or not name[0].isalpha():
        name = f"b_{name}"
    return name[:38]


def set_run_font(run, name: str = "Arial", size: float | None = None, color: str | None = None,
                 bold: bool | None = None, italic: bool | None = None) -> None:
    run.font.name = name
    run._element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:ascii"), name)
    run._element.rPr.rFonts.set(qn("w:hAnsi"), name)
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    if size is not None:
        run.font.size = Pt(size)
    if color:
        run.font.color.rgb = rgb(color)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def set_style_font(style, name: str, size: float, color: str, bold: bool | None = None,
                   italic: bool | None = None) -> None:
    style.font.name = name
    style._element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:ascii"), name)
    style._element.rPr.rFonts.set(qn("w:hAnsi"), name)
    style._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    style.font.size = Pt(size)
    style.font.color.rgb = rgb(color)
    if bold is not None:
        style.font.bold = bold
    if italic is not None:
        style.font.italic = italic


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_border(cell, **edges: dict[str, Any]) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_borders = tc_pr.first_child_found_in("w:tcBorders")
    if tc_borders is None:
        tc_borders = OxmlElement("w:tcBorders")
        tc_pr.append(tc_borders)
    for edge_name, edge_data in edges.items():
        edge_tag = f"w:{edge_name}"
        tag = tc_borders.find(qn(edge_tag))
        if tag is None:
            tag = OxmlElement(edge_tag)
            tc_borders.append(tag)
        for key, value in edge_data.items():
            tag.set(qn(f"w:{key}"), str(value))


def set_paragraph_shading(paragraph, fill: str) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    shd = p_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        p_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_paragraph_border(paragraph, side: str, color: str, size: int = 18, space: int = 6) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = p_pr.find(qn("w:pBdr"))
    if p_bdr is None:
        p_bdr = OxmlElement("w:pBdr")
        p_pr.append(p_bdr)
    tag = p_bdr.find(qn(f"w:{side}"))
    if tag is None:
        tag = OxmlElement(f"w:{side}")
        p_bdr.append(tag)
    tag.set(qn("w:val"), "single")
    tag.set(qn("w:sz"), str(size))
    tag.set(qn("w:space"), str(space))
    tag.set(qn("w:color"), color)


def set_repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def prevent_row_split(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


def set_table_geometry(table, widths: Sequence[int], indent: int = TABLE_INDENT_DXA,
                       cell_margins: dict[str, int] | None = None) -> None:
    if len(widths) != len(table.columns):
        raise ValueError("Table width count must match the number of columns.")
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    tbl_pr = table._tbl.tblPr

    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:type"), "dxa")
    tbl_w.set(qn("w:w"), str(sum(widths)))

    tbl_ind = tbl_pr.find(qn("w:tblInd"))
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:type"), "dxa")
    tbl_ind.set(qn("w:w"), str(indent))

    tbl_layout = tbl_pr.find(qn("w:tblLayout"))
    if tbl_layout is None:
        tbl_layout = OxmlElement("w:tblLayout")
        tbl_pr.append(tbl_layout)
    tbl_layout.set(qn("w:type"), "fixed")

    margins = cell_margins or CELL_MARGIN_DXA
    tbl_cell_mar = tbl_pr.find(qn("w:tblCellMar"))
    if tbl_cell_mar is None:
        tbl_cell_mar = OxmlElement("w:tblCellMar")
        tbl_pr.append(tbl_cell_mar)
    for edge, value in margins.items():
        element = tbl_cell_mar.find(qn(f"w:{edge}"))
        if element is None:
            element = OxmlElement(f"w:{edge}")
            tbl_cell_mar.append(element)
        element.set(qn("w:w"), str(value))
        element.set(qn("w:type"), "dxa")

    grid = table._tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths:
        grid_col = OxmlElement("w:gridCol")
        grid_col.set(qn("w:w"), str(width))
        grid.append(grid_col)

    for row in table.rows:
        for index, cell in enumerate(row.cells):
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.find(qn("w:tcW"))
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                tc_pr.append(tc_w)
            tc_w.set(qn("w:type"), "dxa")
            tc_w.set(qn("w:w"), str(widths[index]))
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER


def set_page_number_start(section, start: int) -> None:
    sect_pr = section._sectPr
    pg_num_type = sect_pr.find(qn("w:pgNumType"))
    if pg_num_type is None:
        pg_num_type = OxmlElement("w:pgNumType")
        sect_pr.append(pg_num_type)
    pg_num_type.set(qn("w:start"), str(start))


def continue_page_numbering(section) -> None:
    """Remove a cloned section restart so numbering continues from the prior section."""
    sect_pr = section._sectPr
    pg_num_type = sect_pr.find(qn("w:pgNumType"))
    if pg_num_type is not None:
        sect_pr.remove(pg_num_type)


def add_page_field(paragraph) -> None:
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for element in (begin, instr, separate, text, end):
        run._r.append(element)
    set_run_font(run, size=8.5, color=MUTED)


class HandbookBuilder:
    def __init__(self, evidence: dict[str, Any], internal_map: dict[str, Any], assets_dir: Path,
                 page_map: dict[str, int] | None = None) -> None:
        self.evidence = evidence
        self.internal_map = internal_map
        self.assets_dir = assets_dir
        self.page_map = page_map or {}
        self.workflows = {workflow["id"]: workflow for workflow in evidence["workflows"]}
        self.workflow_meta = {item["id"]: item for item in evidence["metadataCatalogues"]["workflows"]}
        self.phases = {item["code"]: item for item in evidence["metadataCatalogues"]["phases"]}
        self.documents = {item["code"]: item for item in evidence["metadataCatalogues"]["documents"]}
        self.stakeholders = {item["code"]: item for item in evidence["metadataCatalogues"]["stakeholders"]}
        self.phase_activities = evidence["metadataCatalogues"]["phaseActivities"]
        self.document_components = evidence["metadataCatalogues"]["documentComponents"]
        self.stakeholder_roles = evidence["metadataCatalogues"]["stakeholderRoles"]
        self.workflow_subprocesses = evidence["metadataCatalogues"]["workflowSubprocesses"]
        self.links = evidence["workflowLinks"]
        self.routes = evidence["routeCoverage"]
        self.doc = Document()
        self.bookmark_id = 1
        self.figure_number = 0
        self.table_number = 0
        self._setup_document()
        self.decimal_abstract_num = self._create_numbering("decimal")
        self.bullet_abstract_num = self._create_numbering("bullet")
        self.bullet_num_id = self._new_numbering_instance(self.bullet_abstract_num)

    def _setup_document(self) -> None:
        doc = self.doc
        doc.core_properties.title = "UNDP SGP End-to-End Workflow Handbook"
        doc.core_properties.subject = "Roles, decisions, records, controls and verified outcomes across 31 operational workflows"
        doc.core_properties.author = "UNDP Small Grants Programme"
        doc.core_properties.keywords = "UNDP, SGP, workflow, grant lifecycle, GMS, AMR, controls"
        doc.core_properties.comments = "Generated from validated workflow evidence schema v8."

        for section in doc.sections:
            self._configure_section(section, landscape=False)

        normal = doc.styles["Normal"]
        set_style_font(normal, "Arial", 10.5, BODY)
        normal.paragraph_format.space_before = Pt(0)
        normal.paragraph_format.space_after = Pt(6.5)
        normal.paragraph_format.line_spacing = 1.13
        normal.paragraph_format.widow_control = True

        title = doc.styles["Title"]
        set_style_font(title, "Arial", 29, NAVY, bold=True)
        title.paragraph_format.space_before = Pt(0)
        title.paragraph_format.space_after = Pt(10)
        title.paragraph_format.line_spacing = 1.0

        subtitle = doc.styles["Subtitle"]
        set_style_font(subtitle, "Arial", 14.5, BLUE)
        subtitle.paragraph_format.space_after = Pt(14)
        subtitle.paragraph_format.line_spacing = 1.08

        for style_name, size, color, before, after in [
            ("Heading 1", 18, NAVY, 18, 10),
            ("Heading 2", 14.5, BLUE, 14, 7),
            ("Heading 3", 12, ACCENT, 10, 5),
        ]:
            style = doc.styles[style_name]
            set_style_font(style, "Arial", size, color, bold=True)
            style.paragraph_format.space_before = Pt(before)
            style.paragraph_format.space_after = Pt(after)
            style.paragraph_format.keep_with_next = True
            style.paragraph_format.keep_together = True

        self._add_paragraph_style("Kicker", 9.5, ACCENT, bold=True, before=0, after=6, all_caps=True)
        self._add_paragraph_style("Part Title", 25, NAVY, bold=True, before=4, after=12, line_spacing=1.02)
        self._add_paragraph_style("Workflow Title", 19, NAVY, bold=True, before=0, after=8, line_spacing=1.03)
        self._add_paragraph_style("Lead", 12.2, BLUE, before=0, after=11, line_spacing=1.18)
        self._add_paragraph_style("Small", 8.5, MUTED, before=0, after=3, line_spacing=1.05)
        self._add_paragraph_style("Code", 8.8, BLUE, bold=True, before=0, after=3, line_spacing=1.0)
        self._add_paragraph_style("Caption", 8.5, MUTED, italic=True, before=4, after=10, line_spacing=1.0)
        self._add_paragraph_style("Step Action", 10.8, NAVY, bold=True, before=7, after=2, line_spacing=1.12)
        self._add_paragraph_style("Step Result", 9.8, BODY, before=0, after=7, line_spacing=1.1)
        self._add_paragraph_style("Table Text", 8.8, BODY, before=0, after=0, line_spacing=1.08)
        self._add_paragraph_style("Table Header", 8.7, NAVY, bold=True, before=0, after=0, line_spacing=1.0)

        settings = doc.settings._element
        update_fields = settings.find(qn("w:updateFields"))
        if update_fields is None:
            update_fields = OxmlElement("w:updateFields")
            settings.append(update_fields)
        update_fields.set(qn("w:val"), "true")

    def _configure_section(self, section, landscape: bool, page_start: int | None = None) -> None:
        if landscape:
            section.orientation = WD_ORIENT.LANDSCAPE
            section.page_width = Inches(11)
            section.page_height = Inches(8.5)
        else:
            section.orientation = WD_ORIENT.PORTRAIT
            section.page_width = Inches(8.5)
            section.page_height = Inches(11)
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)
        section.header_distance = Inches(0.49)
        section.footer_distance = Inches(0.49)
        if page_start is not None:
            set_page_number_start(section, page_start)
        else:
            continue_page_numbering(section)

    def _add_paragraph_style(self, name: str, size: float, color: str, bold: bool = False,
                             italic: bool = False, before: float = 0, after: float = 6,
                             line_spacing: float = 1.1, all_caps: bool = False):
        styles = self.doc.styles
        style = styles[name] if name in styles else styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
        style.base_style = styles["Normal"]
        set_style_font(style, "Arial", size, color, bold=bold, italic=italic)
        style.font.all_caps = all_caps
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.line_spacing = line_spacing
        return style

    def _create_numbering(self, kind: str) -> int:
        numbering = self.doc.part.numbering_part.element
        existing = [int(item.get(qn("w:abstractNumId"))) for item in numbering.findall(qn("w:abstractNum"))]
        abstract_num_id = (max(existing) + 1) if existing else 1
        abstract = OxmlElement("w:abstractNum")
        abstract.set(qn("w:abstractNumId"), str(abstract_num_id))
        multi = OxmlElement("w:multiLevelType")
        multi.set(qn("w:val"), "singleLevel")
        abstract.append(multi)
        lvl = OxmlElement("w:lvl")
        lvl.set(qn("w:ilvl"), "0")
        start = OxmlElement("w:start")
        start.set(qn("w:val"), "1")
        lvl.append(start)
        num_fmt = OxmlElement("w:numFmt")
        num_fmt.set(qn("w:val"), "bullet" if kind == "bullet" else "decimal")
        lvl.append(num_fmt)
        lvl_text = OxmlElement("w:lvlText")
        lvl_text.set(qn("w:val"), "•" if kind == "bullet" else "%1.")
        lvl.append(lvl_text)
        lvl_jc = OxmlElement("w:lvlJc")
        lvl_jc.set(qn("w:val"), "left")
        lvl.append(lvl_jc)
        p_pr = OxmlElement("w:pPr")
        tabs = OxmlElement("w:tabs")
        tab = OxmlElement("w:tab")
        tab.set(qn("w:val"), "num")
        tab.set(qn("w:pos"), "540")
        tabs.append(tab)
        p_pr.append(tabs)
        ind = OxmlElement("w:ind")
        ind.set(qn("w:left"), "540")
        ind.set(qn("w:hanging"), "260")
        p_pr.append(ind)
        spacing = OxmlElement("w:spacing")
        spacing.set(qn("w:after"), "80")
        spacing.set(qn("w:line"), "280")
        spacing.set(qn("w:lineRule"), "auto")
        p_pr.append(spacing)
        lvl.append(p_pr)
        if kind == "bullet":
            r_pr = OxmlElement("w:rPr")
            r_fonts = OxmlElement("w:rFonts")
            r_fonts.set(qn("w:ascii"), "Arial")
            r_fonts.set(qn("w:hAnsi"), "Arial")
            r_pr.append(r_fonts)
            lvl.append(r_pr)
        abstract.append(lvl)
        numbering.append(abstract)
        return abstract_num_id

    def _new_numbering_instance(self, abstract_num_id: int) -> int:
        numbering = self.doc.part.numbering_part.element
        existing = [int(item.get(qn("w:numId"))) for item in numbering.findall(qn("w:num"))]
        num_id = (max(existing) + 1) if existing else 1
        num = OxmlElement("w:num")
        num.set(qn("w:numId"), str(num_id))
        abstract_ref = OxmlElement("w:abstractNumId")
        abstract_ref.set(qn("w:val"), str(abstract_num_id))
        num.append(abstract_ref)
        numbering.append(num)
        return num_id

    def _apply_numbering(self, paragraph, num_id: int) -> None:
        p_pr = paragraph._p.get_or_add_pPr()
        num_pr = p_pr.find(qn("w:numPr"))
        if num_pr is None:
            num_pr = OxmlElement("w:numPr")
            p_pr.append(num_pr)
        ilvl = OxmlElement("w:ilvl")
        ilvl.set(qn("w:val"), "0")
        num_id_el = OxmlElement("w:numId")
        num_id_el.set(qn("w:val"), str(num_id))
        num_pr.append(ilvl)
        num_pr.append(num_id_el)

    def add_bullet(self, text: str, container=None, style: str | None = None):
        parent = container or self.doc
        paragraph = parent.add_paragraph(style=style or "Normal")
        self._apply_numbering(paragraph, self.bullet_num_id)
        paragraph.add_run(text)
        return paragraph

    def add_numbered(self, text: str, num_id: int, style: str = "Step Action"):
        paragraph = self.doc.add_paragraph(style=style)
        self._apply_numbering(paragraph, num_id)
        paragraph.add_run(text)
        return paragraph

    def add_bookmark(self, paragraph, name: str) -> str:
        name = safe_bookmark_name(name)
        start = OxmlElement("w:bookmarkStart")
        start.set(qn("w:id"), str(self.bookmark_id))
        start.set(qn("w:name"), name)
        end = OxmlElement("w:bookmarkEnd")
        end.set(qn("w:id"), str(self.bookmark_id))
        paragraph._p.insert(0, start)
        paragraph._p.append(end)
        self.bookmark_id += 1
        return name

    def add_internal_hyperlink(self, paragraph, text: str, anchor: str, color: str = ACCENT,
                               bold: bool = False, underline: bool = False) -> None:
        hyperlink = OxmlElement("w:hyperlink")
        hyperlink.set(qn("w:anchor"), safe_bookmark_name(anchor))
        run = OxmlElement("w:r")
        r_pr = OxmlElement("w:rPr")
        r_fonts = OxmlElement("w:rFonts")
        r_fonts.set(qn("w:ascii"), "Arial")
        r_fonts.set(qn("w:hAnsi"), "Arial")
        r_pr.append(r_fonts)
        color_el = OxmlElement("w:color")
        color_el.set(qn("w:val"), color)
        r_pr.append(color_el)
        if bold:
            r_pr.append(OxmlElement("w:b"))
        underline_el = OxmlElement("w:u")
        underline_el.set(qn("w:val"), "single" if underline else "none")
        r_pr.append(underline_el)
        size = OxmlElement("w:sz")
        size.set(qn("w:val"), "18")
        r_pr.append(size)
        run.append(r_pr)
        text_el = OxmlElement("w:t")
        text_el.text = text
        run.append(text_el)
        hyperlink.append(run)
        paragraph._p.append(hyperlink)

    def add_callout(self, label: str, text: str, kind: str = "info", keep: bool = True):
        schemes = {
            "info": (PALE, ACCENT, NAVY),
            "positive": (GREEN_FILL, GREEN, GREEN),
            "warning": (AMBER_FILL, AMBER, NAVY),
            "risk": (RED_FILL, RED, RED),
            "neutral": (PALER, MUTED, BODY),
        }
        fill, edge, text_color = schemes[kind]
        paragraph = self.doc.add_paragraph()
        paragraph.paragraph_format.left_indent = Inches(0.12)
        paragraph.paragraph_format.right_indent = Inches(0.06)
        paragraph.paragraph_format.space_before = Pt(5)
        paragraph.paragraph_format.space_after = Pt(9)
        paragraph.paragraph_format.line_spacing = 1.08
        paragraph.paragraph_format.keep_together = keep
        set_paragraph_shading(paragraph, fill)
        set_paragraph_border(paragraph, "left", edge, size=22, space=8)
        label_run = paragraph.add_run(f"{label.upper()}  ")
        set_run_font(label_run, size=9.5, color=edge, bold=True)
        body_run = paragraph.add_run(text)
        set_run_font(body_run, size=9.5, color=text_color)
        return paragraph

    def add_picture(self, path: Path, width_inches: float, alt_text: str, caption: str):
        paragraph = self.doc.add_paragraph()
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        paragraph.paragraph_format.space_before = Pt(2)
        paragraph.paragraph_format.space_after = Pt(0)
        paragraph.paragraph_format.keep_with_next = True
        run = paragraph.add_run()
        run.add_picture(str(path), width=Inches(width_inches))
        doc_pr = run._r.xpath(".//wp:docPr")
        if doc_pr:
            doc_pr[0].set("descr", alt_text)
            doc_pr[0].set("title", caption)
        self.figure_number += 1
        caption_p = self.doc.add_paragraph(style="Caption")
        caption_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        caption_p.paragraph_format.keep_together = True
        caption_p.add_run(f"Figure {self.figure_number}. {caption}")
        return paragraph

    def add_table(self, headers: Sequence[str] | None, rows: Sequence[Sequence[str]], widths: Sequence[int],
                  header_fill: str = PALE, alternating: bool = False, landscape: bool = False,
                  prevent_splits: bool = False):
        table = self.doc.add_table(rows=0, cols=len(widths))
        table.alignment = WD_TABLE_ALIGNMENT.LEFT
        border = {"val": "single", "sz": "5", "color": BORDER, "space": "0"}
        if headers:
            header_row = table.add_row()
            set_repeat_table_header(header_row)
            for index, value in enumerate(headers):
                cell = header_row.cells[index]
                set_cell_shading(cell, header_fill)
                paragraph = cell.paragraphs[0]
                paragraph.style = self.doc.styles["Table Header"]
                paragraph.add_run(str(value))
                set_cell_border(cell, top=border, bottom=border, start=border, end=border)
        for row_index, values in enumerate(rows):
            row = table.add_row()
            if prevent_splits:
                prevent_row_split(row)
            for index, value in enumerate(values):
                cell = row.cells[index]
                if alternating and row_index % 2:
                    set_cell_shading(cell, PALER)
                paragraph = cell.paragraphs[0]
                paragraph.style = self.doc.styles["Table Text"]
                paragraph.add_run(str(value))
                set_cell_border(cell, top=border, bottom=border, start=border, end=border)
        set_table_geometry(table, widths)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)
        return table

    def add_label_value_table(self, rows: Sequence[tuple[str, str]], widths=(1980, 7380)):
        table = self.doc.add_table(rows=0, cols=2)
        border = {"val": "single", "sz": "5", "color": BORDER, "space": "0"}
        for label, value in rows:
            row = table.add_row()
            prevent_row_split(row)
            set_cell_shading(row.cells[0], PALE)
            p_label = row.cells[0].paragraphs[0]
            p_label.style = self.doc.styles["Table Header"]
            p_label.add_run(label)
            p_value = row.cells[1].paragraphs[0]
            p_value.style = self.doc.styles["Table Text"]
            p_value.add_run(value)
            for cell in row.cells:
                set_cell_border(cell, top=border, bottom=border, start=border, end=border)
        set_table_geometry(table, widths)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)
        return table

    def add_heading(self, text: str, level: int, bookmark: str | None = None):
        paragraph = self.doc.add_paragraph(text, style=f"Heading {level}")
        if bookmark:
            self.add_bookmark(paragraph, bookmark)
        return paragraph

    def add_page_break(self) -> None:
        # A standalone explicit break can spill to the next page when the preceding
        # page is exactly full, producing a blank page before the intended content.
        # A minimal page-break-before anchor is stable in both Word and LibreOffice.
        paragraph = self.doc.add_paragraph()
        paragraph.paragraph_format.page_break_before = True
        paragraph.paragraph_format.keep_with_next = True
        paragraph.paragraph_format.line_spacing = Pt(1)
        paragraph.paragraph_format.space_before = Pt(0)
        paragraph.paragraph_format.space_after = Pt(0)
        set_run_font(paragraph.add_run("\u200b"), size=1, color=WHITE)

    def set_running_furniture(self, section, landscape: bool = False) -> None:
        content_width = 9.0 if landscape else 6.5
        section.header.is_linked_to_previous = False
        section.footer.is_linked_to_previous = False
        header = section.header
        header_p = header.paragraphs[0]
        header_p.clear()
        header_p.paragraph_format.space_after = Pt(0)
        header_p.paragraph_format.tab_stops.add_tab_stop(Inches(content_width), WD_TAB_ALIGNMENT.RIGHT)
        left = header_p.add_run("SGP KNOWLEDGE AND LEARNING PLATFORM  |  WORKFLOW HANDBOOK")
        set_run_font(left, size=7.7, color=MUTED, bold=True)
        header_p.add_run("\t")
        right = header_p.add_run("CONTROLLED REFERENCE")
        set_run_font(right, size=7.7, color=MUTED, bold=True)

        footer = section.footer
        footer_p = footer.paragraphs[0]
        footer_p.clear()
        footer_p.paragraph_format.space_before = Pt(0)
        footer_p.paragraph_format.tab_stops.add_tab_stop(Inches(content_width / 2), WD_TAB_ALIGNMENT.CENTER)
        footer_p.paragraph_format.tab_stops.add_tab_stop(Inches(content_width), WD_TAB_ALIGNMENT.RIGHT)
        left_f = footer_p.add_run("v1.0  |  Internal implementation reference")
        set_run_font(left_f, size=7.6, color=MUTED)
        footer_p.add_run("\t")
        add_page_field(footer_p)
        footer_p.add_run("\t")
        right_f = footer_p.add_run("Evidence baseline 23 Aug 2026")
        set_run_font(right_f, size=7.6, color=MUTED)

    def build(self) -> Document:
        self._validate_inputs()
        self._cover()
        self._document_control()
        self._contents()
        self._reader_orientation()
        self._system_overview()
        self._operating_model()
        for group in GROUPS:
            self._group_opener(group)
            for workflow_id in group["workflows"]:
                self._workflow_module(self.workflows[workflow_id], group)
        self._appendices()
        return self.doc

    def _validate_inputs(self) -> None:
        expected = [workflow_id for group in GROUPS for workflow_id in group["workflows"]]
        if len(expected) != 31 or len(set(expected)) != 31:
            raise ValueError("The handbook grouping must include 31 unique workflow IDs.")
        if set(expected) != set(self.workflows):
            raise ValueError("The handbook grouping does not reconcile to the validated workflow evidence.")
        for workflow_id in expected:
            diagram = self.assets_dir / f"workflow-{workflow_id}.png"
            if not diagram.exists():
                raise FileNotFoundError(diagram)
            with Image.open(diagram) as image:
                if image.width != 2400 or image.height < 500:
                    raise ValueError(f"Unexpected diagram geometry for {workflow_id}: {image.size}")

    def _cover(self) -> None:
        section = self.doc.sections[0]
        section.header.is_linked_to_previous = False
        section.footer.is_linked_to_previous = False
        section.header.paragraphs[0].clear()
        section.footer.paragraphs[0].clear()

        logo_p = self.doc.add_paragraph()
        logo_p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        logo_p.paragraph_format.space_after = Pt(44)
        logo_run = logo_p.add_run()
        undp_logo = self.assets_dir / "undp-logo.png"
        if undp_logo.exists():
            logo_run.add_picture(str(undp_logo), width=Inches(0.62))
            for doc_pr in logo_run._r.xpath(".//wp:docPr"):
                doc_pr.set("descr", "United Nations Development Programme logo")

        kicker = self.doc.add_paragraph(style="Kicker")
        kicker.alignment = WD_ALIGN_PARAGRAPH.CENTER
        kicker.add_run("GEF SMALL GRANTS PROGRAMME  |  UNDP")

        title = self.doc.add_paragraph(style="Title")
        title.alignment = WD_ALIGN_PARAGRAPH.CENTER
        title.add_run("End-to-End Workflow Handbook")

        subtitle = self.doc.add_paragraph(style="Subtitle")
        subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
        subtitle.add_run("Roles, decisions, records, controls and verified outcomes across 31 operational workflows")

        rule = self.doc.add_paragraph()
        rule.paragraph_format.space_before = Pt(8)
        rule.paragraph_format.space_after = Pt(20)
        set_paragraph_border(rule, "bottom", ACCENT, size=12, space=8)

        descriptor = self.doc.add_paragraph()
        descriptor.alignment = WD_ALIGN_PARAGRAPH.CENTER
        descriptor.paragraph_format.space_after = Pt(24)
        run = descriptor.add_run(
            "A designed operational reference for the UNDP Small Grants Programme platform, connecting user actions, "
            "authority, evidence, lifecycle metadata, system behavior and tested completion."
        )
        set_run_font(run, size=11.2, color=BODY)

        metric = self.doc.add_paragraph()
        metric.alignment = WD_ALIGN_PARAGRAPH.CENTER
        metric.paragraph_format.space_before = Pt(12)
        metric.paragraph_format.space_after = Pt(62)
        set_paragraph_shading(metric, NAVY)
        metric_run = metric.add_run("31 WORKFLOWS   ·   68 INTERNAL ROUTES   ·   6 ROLE PROFILES   ·   152 OPERATIONAL REQUIREMENTS")
        set_run_font(metric_run, size=9.5, color=WHITE, bold=True)

        edition = self.doc.add_paragraph()
        edition.alignment = WD_ALIGN_PARAGRAPH.CENTER
        edition.paragraph_format.space_after = Pt(4)
        set_run_font(edition.add_run("Version 1.0  |  23 August 2026"), size=10, color=BLUE, bold=True)
        status = self.doc.add_paragraph()
        status.alignment = WD_ALIGN_PARAGRAPH.CENTER
        set_run_font(status.add_run("Status: locally implemented and tested; external production gates remain explicit"),
                     size=9, color=MUTED, italic=True)

        sgp_logo = ROOT / "public" / "brand" / "sgp-logo-transparent.png"
        if sgp_logo.exists():
            sgp_p = self.doc.add_paragraph()
            sgp_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            sgp_p.paragraph_format.space_before = Pt(12)
            sgp_run = sgp_p.add_run()
            sgp_run.add_picture(str(sgp_logo), width=Inches(1.35))
            for doc_pr in sgp_run._r.xpath(".//wp:docPr"):
                doc_pr.set("descr", "GEF Small Grants Programme logo")

        main_section = self.doc.add_section(WD_SECTION.NEW_PAGE)
        self._configure_section(main_section, landscape=False, page_start=1)
        self.set_running_furniture(main_section, landscape=False)

    def _document_control(self) -> None:
        self.add_heading("Document control", 1, "document_control")
        self.add_label_value_table([
            ("Document", "UNDP SGP End-to-End Workflow Handbook"),
            ("Version", "1.0"),
            ("Date", "23 August 2026"),
            ("Purpose", "Explain the implemented workflows, role boundaries, evidence, controls, handoffs and tested outcomes."),
            ("Primary audience", "UNDP SGP programme, operations, product, data, assurance, implementation and testing teams."),
            ("Coverage", "WF-001 to WF-031; 68 signed-in routes; role-specific workspaces; canonical operational and GMS records."),
            ("Evidence baseline", f"{self.evidence['schemaVersion']} generated {self.evidence['generatedAt']}"),
            ("Source status", "Validated local reference implementation. Not a statement of production deployment or institutional approval."),
        ])
        self.add_callout(
            "Controlled interpretation",
            "This handbook distinguishes runtime-enforced handoffs from linked read models, mapped-local topology and external integrations. "
            "A mapped relationship must not be read as an automatic technical gate.",
            "warning",
        )
        self.add_heading("Revision and use", 2)
        self.doc.add_paragraph(
            "The handbook is generated from the same validated workflow catalogue used by the platform's route, metadata and acceptance "
            "contracts. If workflow authority, stages, documents or cross-workflow gates change, the catalogue and this handbook should be "
            "regenerated together. Operational owners should use it for design review, walkthroughs, acceptance planning, training and migration mapping."
        )
        self.add_heading("What this document does not replace", 2)
        for item in [
            "UNDP policies, delegated authorities, financial rules, information-security controls or records-retention schedules.",
            "Production operating procedures for institutional identity, source-system integration, deployment, recovery or incident response.",
            "Formal user acceptance, accessibility, privacy, cybersecurity or programme-owner sign-off.",
        ]:
            self.add_bullet(item)

    def _toc_entries(self) -> list[tuple[str, str, str, int]]:
        entries = [
            ("Reader orientation", "reader_orientation", "reader_orientation", 0),
            ("Whole-system lifecycle map", "system_overview", "system_overview", 0),
            ("Roles, governance and evidence model", "operating_model", "operating_model", 0),
        ]
        for group in GROUPS:
            part_key = f"part_{group['id']}"
            entries.append((f"Part {group['id']} — {group['title']}", part_key, part_key, 0))
            for workflow_id in group["workflows"]:
                workflow = self.workflows[workflow_id]
                entries.append((f"{workflow_id}  {workflow['title']}", workflow_id, f"wf_{workflow_id}", 1))
        for letter, title in [
            ("A", "Workflow quick index"),
            ("B", "Lifecycle phases and activities"),
            ("C", "Document and component register"),
            ("D", "Stakeholder and authority-role register"),
            ("E", "Cross-workflow handoff register"),
            ("F", "Route-to-workflow map"),
            ("G", "Verification evidence matrix"),
            ("H", "External production gates"),
            ("I", "Glossary and source baseline"),
        ]:
            entries.append((f"Appendix {letter} — {title}", f"appendix_{letter}", f"appendix_{letter}", 0))
        return entries

    def _contents(self) -> None:
        self.add_page_break()
        heading = self.add_heading("Contents", 1, "contents")
        heading.paragraph_format.space_after = Pt(4)
        note = self.doc.add_paragraph(style="Small")
        note.add_run("Static page numbers are verified against the rendered edition; entries are linked within Word.")
        table = self.doc.add_table(rows=0, cols=2)
        for label, key, anchor, level in self._toc_entries():
            row = table.add_row()
            prevent_row_split(row)
            label_cell, page_cell = row.cells
            if level == 0:
                set_cell_shading(label_cell, PALE)
                set_cell_shading(page_cell, PALE)
            p = label_cell.paragraphs[0]
            p.paragraph_format.left_indent = Inches(0.18 if level else 0)
            p.paragraph_format.space_after = Pt(0)
            self.add_internal_hyperlink(p, label, anchor, color=NAVY if level == 0 else BLUE, bold=level == 0)
            page_p = page_cell.paragraphs[0]
            page_p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            page_p.paragraph_format.space_after = Pt(0)
            page_value = str(self.page_map.get(key, "000"))
            run = page_p.add_run(page_value)
            set_run_font(run, size=9, color=NAVY if level == 0 else MUTED, bold=level == 0)
            no_border = {"val": "nil", "sz": "0", "color": WHITE, "space": "0"}
            bottom = {"val": "single", "sz": "3", "color": "D9E3EC", "space": "0"}
            for cell in row.cells:
                set_cell_border(cell, top=no_border, start=no_border, end=no_border, bottom=bottom)
        set_table_geometry(table, [8560, 800])

    def _reader_orientation(self) -> None:
        self.add_page_break()
        marker = self.doc.add_paragraph("READER ORIENTATION", style="Kicker")
        self.add_bookmark(marker, "reader_orientation")
        self.add_heading("Why this handbook exists", 1)
        lead = self.doc.add_paragraph(style="Lead")
        lead.add_run(
            "The platform is a connected set of governed workspaces, not a single undifferentiated workflow. This handbook explains how "
            "each user moves through those workspaces, which evidence is created, who has authority, and how completion is proven."
        )
        self.doc.add_paragraph(
            "The documented scope is the UNDP-only internal operating product. It covers the principal programme roles, a focused Platform "
            "Administrator, canonical master data, grant-lifecycle records, annual reporting and the six integrated GMS families. Applicants, "
            "grantees, community contributors, source-system owners and institutional approvers may participate in workflows without being one of "
            "the six signed-in account profiles."
        )
        self.add_callout(
            "Scope boundary",
            "Public events, AI Studio, grant visualization, public knowledge and public export experiences remain part of the wider platform, "
            "but this handbook concentrates on protected internal grant operations and their supporting account functions.",
            "info",
        )

        self.add_heading("How to read a workflow module", 2)
        reading_items = [
            ("WF code and title", "The stable identifier and plain-language purpose of the workflow."),
            ("At a glance", "Family, lifecycle phase, scope, control model, sensitivity, routes and terminal outcome."),
            ("Diagram", "The normal actor sequence, system confirmations, authority/evidence gate, rework path and completion."),
            ("RACI and authority", "Who performs, authorizes, advises or receives information, and the authority basis that applies."),
            ("Documents and records", "What enters, is updated, becomes frozen or is exported, including P, D, ST and record codes."),
            ("Connections", "Incoming and outgoing handoffs with the exact enforcement classification."),
            ("Verification", "Named executable evidence and the retained artifacts that demonstrate completion."),
        ]
        self.add_table(["Element", "How to use it"], reading_items, [2200, 7160], alternating=True)

        self.add_heading("Code system", 2)
        for label, explanation in [
            ("WF-001…WF-031", "End-to-end workflow identifiers."),
            ("P00…P11", "Lifecycle phases from country-programme setup through global reporting."),
            ("D01…D31", "Governed document and business-package families."),
            ("ST01…ST21", "Stakeholder families; child codes distinguish material authority roles."),
            ("REC-*", "Structured operational records and canonical relationships."),
        ]:
            paragraph = self.doc.add_paragraph()
            run = paragraph.add_run(f"{label}  ")
            set_run_font(run, size=10.2, color=BLUE, bold=True)
            paragraph.add_run(explanation)

        self.add_heading("What 'implemented' means here", 2)
        for item in [
            "A user can enter the required typed data through the relevant local interface.",
            "Authority, scope, validation, optimistic versioning and separation-of-duty rules are applied locally.",
            "The backend or governed offline fallback retains records, versions, links and audit history.",
            "Terminal outcomes and generated exports are tested, opened or parsed where applicable.",
            "Forbidden, stale, incomplete or out-of-scope actions are rejected without an unauthorized terminal write.",
            "External production integrations and institutional approvals are identified rather than simulated as complete.",
        ]:
            self.add_bullet(item)

    def _system_overview(self) -> None:
        self.add_page_break()
        marker = self.doc.add_paragraph("WHOLE-SYSTEM VIEW", style="Kicker")
        self.add_bookmark(marker, "system_overview")
        self.add_heading("How the workflow groups connect", 1)
        self.doc.add_paragraph(
            "The eight parts follow the operating logic of the platform. Foundation records enable award work; decisions create the agreement "
            "and grant envelope; delivery generates monitored and validated evidence; finance and source exchanges are reconciled; annual reporting, "
            "analytics and knowledge products publish bounded outputs; support and administration remain cross-cutting. WF-025 proves the composite path."
        )
        overview_path = self.assets_dir / "workflow-overview.png"
        self.add_picture(
            overview_path,
            6.25,
            "Overview diagram showing the eight workflow handbook parts from programme foundations through the integrated lifecycle capstone.",
            "Whole-system workflow-group map.",
        )
        self.add_callout(
            "Reading the arrows",
            "Solid arrows show the principal reading sequence. Dashed arrows show cross-cutting support or stewardship. The detailed connection "
            "tables in each workflow state whether an individual handoff is runtime enforced, a linked read model, mapped locally or external.",
            "neutral",
        )

    def _operating_model(self) -> None:
        self.add_page_break()
        marker = self.doc.add_paragraph("OPERATING MODEL", style="Kicker")
        self.add_bookmark(marker, "operating_model")
        self.add_heading("Roles, authority and evidence", 1)
        self.doc.add_paragraph(
            "Navigation is role-specific. Authority is not inferred from a visible tab or job title alone: the system resolves the active country, "
            "programme, record assignment, appointment, delegation, committee membership, recusal state and workflow stage that apply to the action."
        )
        self.add_table(
            ["Signed-in profile", "Primary operating contribution", "Authority basis"],
            ROLE_REFERENCE,
            [1800, 3880, 3680],
            alternating=True,
            prevent_splits=True,
        )

        self.add_heading("Cross-workflow handoff classes", 2)
        rows = [(HANDOFF_LABELS[key], HANDOFF_EXPLANATIONS[key]) for key in [
            "runtime-enforced", "linked-read-model", "mapped-local", "external-integration"
        ]]
        self.add_table(["Classification", "Meaning"], rows, [2100, 7260], alternating=True, prevent_splits=True)
        counts = self.evidence["counts"]
        self.add_callout(
            "Current handoff baseline",
            f"{counts['workflowLinks']} total relationships: {counts['runtimeEnforcedHandoffs']} runtime enforced, "
            f"{counts['linkedReadModelHandoffs']} linked read models, {counts['mappedLocalHandoffs']} mapped locally and "
            f"{counts['externalIntegrationHandoffs']} external integration.",
            "info",
        )

        self.add_heading("Versioning, audit and correction principles", 2)
        for item in [
            "Draft work can be revised by its authorized owner; submitted or attested evidence is frozen with a version and checksum.",
            "Downstream decisions cite exact upstream versions rather than silently following a later draft.",
            "Terminal records are immutable unless the workflow explicitly supports return, reopening, supersession or a governed successor.",
            "Protected corrections preserve the original value and version, record approvals, recalculate downstream impact and retain audit history.",
            "Exports identify the role, scope, view, version and evidence used; draft exports are marked as drafts rather than canonical records.",
        ]:
            self.add_bullet(item)

        self.add_heading("Verification standard", 2)
        standard = self.evidence["testStandard"]
        for label, key in [
            ("Successful path", "successfulPath"),
            ("Rejection path", "rejectionPath"),
            ("Persistence", "persistence"),
            ("Exports", "exports"),
        ]:
            paragraph = self.doc.add_paragraph()
            run = paragraph.add_run(f"{label}. ")
            set_run_font(run, color=BLUE, bold=True)
            paragraph.add_run(standard[key])

    def _group_opener(self, group: dict[str, Any]) -> None:
        self.add_page_break()
        marker = self.doc.add_paragraph(f"PART {group['id']} OVERVIEW", style="Kicker")
        self.add_bookmark(marker, f"part_{group['id']}")
        numeral = self.doc.add_paragraph()
        numeral.paragraph_format.space_after = Pt(2)
        set_run_font(numeral.add_run(group["id"]), size=42, color=PALE, bold=True)
        title = self.doc.add_paragraph(group["title"], style="Part Title")
        lead = self.doc.add_paragraph(group["summary"], style="Lead")
        lead.paragraph_format.space_after = Pt(18)
        self.add_callout("What this part establishes", group["establishes"], "info")
        self.add_heading("Included workflows", 2)
        for workflow_id in group["workflows"]:
            workflow = self.workflows[workflow_id]
            paragraph = self.add_bullet("")
            paragraph.clear()
            self._apply_numbering(paragraph, self.bullet_num_id)
            self.add_internal_hyperlink(
                paragraph,
                f"{workflow_id}  {workflow['title']}",
                f"wf_{workflow_id}",
                color=BLUE,
                bold=True,
            )
        actors = sorted({actor for workflow_id in group["workflows"] for actor in self.workflows[workflow_id]["actors"]})
        self.add_heading("Direct operating actors", 2)
        self.doc.add_paragraph(join_nonempty(actors, " · "))

    def _workflow_routes(self, workflow_id: str) -> list[str]:
        return [entry["path"] for entry in self.routes if workflow_id in entry["workflowIds"]]

    def _workflow_module(self, workflow: dict[str, Any], group: dict[str, Any]) -> None:
        workflow_id = workflow["id"]
        meta = self.workflow_meta[workflow_id]
        intersection = workflow["intersection"]
        self.add_page_break()
        nav = self.doc.add_paragraph()
        nav.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        nav.paragraph_format.space_after = Pt(3)
        self.add_internal_hyperlink(nav, "Back to contents", "contents", color=MUTED)
        marker = self.doc.add_paragraph(f"WORKFLOW {workflow_id}", style="Kicker")
        self.add_bookmark(marker, f"wf_{workflow_id}")
        title = self.doc.add_paragraph(workflow["title"], style="Workflow Title")
        family = self.doc.add_paragraph(style="Code")
        family.add_run(f"{workflow['family']}  |  Part {group['id']}: {group['title']}")

        purpose = self.doc.add_paragraph(style="Lead")
        purpose.add_run(workflow["purpose"])
        self.doc.add_paragraph(
            f"This {humanize(meta['workflowClass']).lower()} workflow operates at {join_nonempty(meta['scopeLevels'], ', ')} scope and uses a "
            f"{humanize(meta['controlPattern']).lower()} control pattern. Completion means {workflow['terminalOutcome'].rstrip('.')}. "
            f"If work must be repeated, {meta['reworkPolicy'][0].lower() + meta['reworkPolicy'][1:]}"
        )

        phase_text = join_nonempty([
            f"{use['phaseCode']} {self.phases[use['phaseCode']]['title']} ({humanize(use['role']).lower()})"
            for use in meta["phaseUses"]
        ])
        routes = self._workflow_routes(workflow_id)
        route_text = "All 57 role-scoped workspace routes; see Appendix F." if workflow_id == "WF-025" else join_nonempty(routes, " · ")
        at_glance = [
            ("Direct actors", join_nonempty(workflow["actors"])),
            ("Lifecycle phases", phase_text),
            ("Initiation / repeatability", f"{humanize(meta['initiation'])} / {humanize(meta['repeatability'])}"),
            ("Control / sensitivity", f"{humanize(meta['controlPattern'])} / {humanize(meta['sensitivity'])}"),
            ("Primary entry points", route_text or "Composite or nested workflow entry"),
            ("Terminal outcome", workflow["terminalOutcome"]),
        ]
        self.add_label_value_table(at_glance)

        self.add_heading("Before the workflow starts", 2)
        for item in workflow["preconditions"]:
            self.add_bullet(item)
        incoming = [link for link in self.links if link["to"] == workflow_id]
        if incoming:
            self.add_callout(
                "Upstream context",
                join_nonempty([f"{link['from']} {link['handoff']} [{HANDOFF_LABELS[link['enforcement']]}]" for link in incoming]),
                "neutral",
            )

        self.add_page_break()
        self.add_heading("Workflow diagram", 2)
        diagram = self.assets_dir / f"workflow-{workflow_id}.png"
        self.add_picture(
            diagram,
            5.95,
            f"{workflow_id} diagram showing entry conditions, each actor action, system confirmation, authority gate, rework path, terminal outcome and outputs.",
            f"{workflow_id} — {workflow['title']}.",
        )

        self.add_heading("Detailed operating procedure", 2)
        step_num_id = self._new_numbering_instance(self.decimal_abstract_num)
        raci_by_participant = {item["participant"].lower(): item["raci"] for item in intersection["stakeholders"]}
        for step in workflow["steps"]:
            actor_key = step["actor"].lower()
            raci = raci_by_participant.get(actor_key)
            actor_label = f"{step['actor']}" + (f" [{raci}]" if raci else "")
            action_p = self.add_numbered(f"{actor_label}: {step['action']}", step_num_id)
            action_p.paragraph_format.keep_with_next = True
            result_p = self.doc.add_paragraph(style="Step Result")
            result_p.paragraph_format.left_indent = Inches(0.38)
            set_paragraph_shading(result_p, PALER)
            set_paragraph_border(result_p, "left", ACCENT, size=14, space=6)
            system_label = result_p.add_run("System confirmation. ")
            set_run_font(system_label, size=9.8, color=ACCENT, bold=True)
            result_p.add_run(step["systemResult"])

        self.add_heading("Who does what", 2)
        stakeholder_rows = []
        for item in intersection["stakeholders"]:
            codes = ", ".join(item["stakeholderCodes"])
            participant = f"{item['participant']}\n{codes}"
            stakeholder_rows.append((participant, item["raci"], item["contribution"], item["handoff"]))
        self.add_table(
            ["Participant", "RACI", "Contribution", "Handoff responsibility"],
            stakeholder_rows,
            [1750, 950, 3330, 3330],
            alternating=True,
            prevent_splits=True,
        )
        self.add_callout("Evidence gate", intersection["evidenceGate"], "warning")
        self.add_callout("Separation of duties", intersection["separationRule"], "info")

        self.add_heading("Lifecycle intersections and governed subprocesses", 2)
        phase_activities = [
            item for item in self.phase_activities
            if workflow_id in item.get("workflowIds", [])
        ]
        subprocesses = [
            item for item in self.workflow_subprocesses
            if item.get("parentWorkflowId") == workflow_id
        ]
        if phase_activities:
            self.doc.add_paragraph(
                "Material phase activities: " + join_nonempty(
                    [f"{item['code']} {item['label']} ({humanize(item['activityKind']).lower()})" for item in phase_activities]
                )
            )
        if subprocesses:
            self.doc.add_paragraph(
                "Governed subprocesses: " + join_nonempty(
                    [f"{item['code']} {item['label']}" for item in sorted(subprocesses, key=lambda value: value.get('sequence', 0))]
                )
            )
        self.doc.add_paragraph(
            "Completion semantics: " + meta["completionSemantics"] + "  Rework policy: " + meta["reworkPolicy"]
        )

        self.add_heading("Documents, records and retained artifacts", 2)
        document_rows: list[tuple[str, str, str]] = []
        document_inputs = intersection["documentInputs"]
        document_outputs = intersection["documentOutputs"]
        if workflow_id in {"WF-009", "WF-025"} and len(set(document_inputs + document_outputs)) > 12:
            document_rows.append((
                "Cross-lifecycle",
                f"D01-D31 ({len(set(document_inputs + document_outputs))} document families referenced)",
                "The complete document register, classifications, version policies and 46 material components are in Appendix C.",
            ))
            for code in document_outputs:
                document = self.documents[code]
                document_rows.append(("Output", code, document["businessPackage"]))
        else:
            for code in document_inputs:
                document_rows.append(("Input", code, self.documents[code]["businessPackage"]))
            for code in document_outputs:
                document_rows.append(("Output", code, self.documents[code]["businessPackage"]))
        for code in intersection["recordInputs"]:
            document_rows.append(("Record input", code, humanize(code.replace("REC-", ""))))
        for code in intersection["recordOutputs"]:
            document_rows.append(("Record output", code, humanize(code.replace("REC-", ""))))
        if document_rows:
            self.add_table(["Direction", "Code", "Business package or record"], document_rows,
                           [1450, 1650, 6260], alternating=True)
        components = [item for item in self.document_components if workflow_id in item.get("workflowIds", [])]
        if components:
            self.doc.add_paragraph(
                "Material document components: " + join_nonempty(
                    [f"{item['code']} {item['label']}" for item in components]
                )
            )
        if workflow["persistedArtifacts"]:
            self.add_heading("Persisted completion evidence", 3)
            for item in workflow["persistedArtifacts"]:
                self.add_bullet(item)
        if workflow["exportArtifacts"]:
            self.add_heading("Generated outputs and exports", 3)
            for item in workflow["exportArtifacts"]:
                self.add_bullet(item)
        else:
            self.add_callout("Export treatment", "This workflow intentionally retains its outcome in the governed account or operational record; it has no separate generated export.", "neutral")

        self.add_heading("Exceptions, recovery and immutability", 2)
        for item in workflow["failurePaths"]:
            self.add_bullet(item)
        self.add_callout(
            "Rework rule",
            meta["reworkPolicy"],
            "risk" if "never" in meta["reworkPolicy"].lower() or "immutable" in meta["reworkPolicy"].lower() else "warning",
        )

        self.add_heading("Connected workflows", 2)
        connections = [link for link in self.links if link["from"] == workflow_id or link["to"] == workflow_id]
        connection_rows = []
        for link in connections:
            direction = f"Incoming from {link['from']}" if link["to"] == workflow_id else f"Outgoing to {link['to']}"
            meaning = f"{link['handoff']} {HANDOFF_EXPLANATIONS[link['enforcement']]}"
            connection_rows.append((direction, link["artifact"], HANDOFF_LABELS[link["enforcement"]], meaning))
        if connection_rows:
            self.add_table(
                ["Relationship", "Artifact", "Classification", "What the connection means"],
                connection_rows,
                [1700, 1450, 1550, 4660],
                alternating=True,
                prevent_splits=True,
            )
        else:
            self.doc.add_paragraph("No direct cross-workflow edge is declared beyond the workflow's own records and account-scoped state.")

        self.add_heading("System entry points and verification", 2)
        if workflow_id == "WF-025":
            self.doc.add_paragraph("Entry points: the composite journey is exercised across all role-scoped workspace routes; Appendix F contains the complete route map.")
        else:
            for route in routes:
                paragraph = self.doc.add_paragraph(style="Code")
                paragraph.add_run(route)
        for evidence in workflow["evidence"]:
            paragraph = self.add_bullet("")
            paragraph.clear()
            self._apply_numbering(paragraph, self.bullet_num_id)
            level_run = paragraph.add_run(f"{evidence['level'].upper()}  ")
            set_run_font(level_run, size=9.5, color=ACCENT, bold=True)
            paragraph.add_run(f"{evidence['assertion']}  ({evidence['file']})")
        dependencies = intersection.get("productionDependencies") or []
        if dependencies:
            self.add_heading("Production dependencies", 3)
            for dependency in dependencies:
                self.add_bullet(dependency)
        else:
            self.add_callout(
                "Production dependency",
                "No workflow-specific dependency beyond the common production gates in Appendix H.",
                "neutral",
            )
        self.add_callout(
            "Completion checkpoint",
            f"The workflow is complete when '{workflow['terminalOutcome']}' is persisted with scope, version, history and the listed evidence. "
            "Executable evidence confirms the local implementation; institutional UAT and production assurance remain separate decisions.",
            "positive",
        )

    def _appendix_heading(self, letter: str, title: str, page_break: bool = True) -> None:
        if page_break:
            self.add_page_break()
        marker = self.doc.add_paragraph(f"APPENDIX {letter} REFERENCE", style="Kicker")
        self.add_bookmark(marker, f"appendix_{letter}")
        self.add_heading(f"Appendix {letter}. {title}", 1)

    def _appendices(self) -> None:
        self._appendix_a()
        self._appendix_b()
        self._appendix_c()
        self._appendix_d()
        landscape = self.doc.add_section(WD_SECTION.NEW_PAGE)
        self._configure_section(landscape, landscape=True)
        self.set_running_furniture(landscape, landscape=True)
        self._appendix_e(page_break=False)
        self._appendix_f(landscape=True)
        self._appendix_g(landscape=True)
        portrait = self.doc.add_section(WD_SECTION.NEW_PAGE)
        self._configure_section(portrait, landscape=False)
        self.set_running_furniture(portrait, landscape=False)
        self._appendix_h(page_break=False)
        self._appendix_i()

    def _appendix_a(self) -> None:
        self._appendix_heading("A", "Workflow quick index")
        group_by_workflow = {workflow_id: group for group in GROUPS for workflow_id in group["workflows"]}
        rows = []
        for workflow_id in sorted(self.workflows):
            workflow = self.workflows[workflow_id]
            group = group_by_workflow[workflow_id]
            accountable = [item["participant"] for item in workflow["intersection"]["stakeholders"] if item["raci"] == "Accountable"]
            rows.append((workflow_id, workflow["title"], f"Part {group['id']}", join_nonempty(accountable), workflow["terminalOutcome"]))
        self.add_table(["ID", "Workflow", "Part", "Accountable actor(s)", "Terminal outcome"], rows,
                       [750, 2850, 850, 2100, 2810], alternating=True, prevent_splits=True)

    def _appendix_b(self) -> None:
        self._appendix_heading("B", "Lifecycle phases and material activities")
        phase_rows = []
        for code in sorted(self.phases):
            phase = self.phases[code]
            phase_rows.append((code, phase["title"], phase["unitOfWork"], phase["gateType"], phase["reentryPolicy"]))
        self.add_table(["Code", "Lifecycle phase", "Unit of work", "Gate", "Re-entry policy"], phase_rows,
                       [650, 2350, 2250, 1550, 2560], alternating=True, prevent_splits=True)
        self.add_heading("37 independently meaningful phase activities", 2)
        activity_rows = [
            (item["code"], item["parentCode"], item["label"], humanize(item["activityKind"]), ", ".join(item["workflowIds"]))
            for item in self.phase_activities
        ]
        self.add_table(["Code", "Phase", "Activity", "Kind", "Workflow use"], activity_rows,
                       [1550, 700, 3050, 1350, 2710], alternating=True)

    def _appendix_c(self) -> None:
        self._appendix_heading("C", "Document and material-component register")
        document_rows = []
        for code in sorted(self.documents):
            item = self.documents[code]
            document_rows.append((
                code,
                item["businessPackage"],
                humanize(item["artifactForm"]),
                humanize(item["recordMode"]),
                item["defaultClassification"],
                item["versionPolicy"],
            ))
        self.add_table(
            ["Code", "Business package", "Form", "Record mode", "Class", "Version policy"],
            document_rows,
            [650, 2660, 1150, 1200, 900, 2800],
            alternating=True,
            prevent_splits=True,
        )
        self.add_heading("46 independently meaningful document components", 2)
        component_rows = [
            (item["code"], item["parentCode"], item["label"], humanize(item["componentKind"]),
             humanize(item["requiredness"]), ", ".join(item["workflowIds"]))
            for item in self.document_components
        ]
        self.add_table(["Code", "Parent", "Component", "Kind", "Requiredness", "Workflow use"], component_rows,
                       [1750, 800, 2720, 1200, 1250, 1640], alternating=True)

    def _appendix_d(self) -> None:
        self._appendix_heading("D", "Stakeholder and authority-role register")
        stakeholder_rows = []
        for code in sorted(self.stakeholders):
            item = self.stakeholders[code]
            stakeholder_rows.append((
                code,
                item["canonicalLabel"],
                humanize(item["identityMode"]),
                item["defaultAccess"],
                item["authorityBasis"],
            ))
        self.add_table(["Code", "Stakeholder", "Identity mode", "Default access", "Authority basis"], stakeholder_rows,
                       [700, 1900, 2200, 1100, 3460], alternating=True, prevent_splits=True)
        self.add_heading("31 independently meaningful authority roles", 2)
        role_rows = [
            (item["code"], item["parentCode"], item["label"], humanize(item["roleKind"]),
             item["authorityBoundary"], ", ".join(item["workflowIds"]))
            for item in self.stakeholder_roles
        ]
        self.add_table(["Code", "Parent", "Role", "Kind", "Authority boundary", "Workflow use"], role_rows,
                       [1550, 750, 1450, 1200, 3000, 1410], alternating=True, prevent_splits=True)

    def _appendix_e(self, page_break: bool = True) -> None:
        self._appendix_heading("E", "Cross-workflow handoff register", page_break=page_break)
        counts = Counter(link["enforcement"] for link in self.links)
        self.add_callout(
            "Classification baseline",
            f"{len(self.links)} handoffs: {counts['runtime-enforced']} runtime enforced, {counts['linked-read-model']} linked read models, "
            f"{counts['mapped-local']} mapped locally and {counts['external-integration']} external integration.",
            "info",
        )
        rows = [
            (link["from"], link["to"], humanize(link["relationship"]), link["artifact"], HANDOFF_LABELS[link["enforcement"]],
             link["handoff"], link.get("evidence", {}).get("assertion", ""))
            for link in self.links
        ]
        self.add_table(
            ["From", "To", "Relation", "Artifact", "Class", "Business handoff", "Evidence meaning"],
            rows,
            [700, 700, 1150, 1200, 1500, 3430, 4280],
            alternating=True,
            prevent_splits=True,
        )

    def _appendix_f(self, landscape: bool) -> None:
        self._appendix_heading("F", "Route-to-workflow map")
        rows = []
        for route in self.routes:
            workflows = route["workflowIds"]
            titles = [self.workflows[item]["title"] for item in workflows if item in self.workflows]
            rows.append((route["path"], ", ".join(workflows), join_nonempty(titles, " · ")))
        self.add_table(["Canonical route", "Workflow IDs", "Purpose"], rows,
                       [4300, 1800, 6860], alternating=True, prevent_splits=True)

    def _appendix_g(self, landscape: bool) -> None:
        self._appendix_heading("G", "Verification evidence and export matrix")
        rows = []
        for workflow_id in sorted(self.workflows):
            workflow = self.workflows[workflow_id]
            exports = join_nonempty(workflow["exportArtifacts"]) or "No separate export"
            for evidence in workflow["evidence"]:
                rows.append((workflow_id, evidence["level"].upper(), evidence["assertion"], evidence["file"], exports))
        self.add_table(["WF", "Level", "Assertion", "Evidence file", "Export treatment"], rows,
                       [700, 850, 4550, 3550, 3310], alternating=True, prevent_splits=True)
        self.add_callout(
            "Interpretation",
            "These tests confirm the bounded local product behavior, persistence and export contents. They do not replace institutional UAT, "
            "production integration testing or formal operational sign-off.",
            "warning",
        )

    def _appendix_h(self, page_break: bool = True) -> None:
        self._appendix_heading("H", "External production gates", page_break=page_break)
        gaps = self.internal_map.get("remainingGaps") or []
        if gaps:
            rows = [(item["gap"], item["owner"], item["closure"]) for item in gaps]
        else:
            rows = [(item, "Institutional owner", "Complete the approved production connection and record assurance evidence.")
                    for item in COMMON_EXTERNAL_GATES]
        self.add_table(["External gate", "Owner", "Closure required"], rows, [3000, 2200, 4160], alternating=True, prevent_splits=True)
        self.add_heading("Workflow-specific dependencies", 2)
        dependencies: dict[str, list[str]] = defaultdict(list)
        for workflow in self.workflows.values():
            for dependency in workflow["intersection"].get("productionDependencies") or []:
                dependencies[dependency].append(workflow["id"])
        dep_rows = [(dependency, ", ".join(ids)) for dependency, ids in sorted(dependencies.items())]
        self.add_table(["Dependency", "Relevant workflows"], dep_rows, [7200, 2160], alternating=True)

    def _appendix_i(self) -> None:
        self._appendix_heading("I", "Glossary and source baseline")
        self.add_table(["Term", "Meaning"], GLOSSARY, [1800, 7560], alternating=True, prevent_splits=True)
        self.add_heading("Source baseline", 2)
        counts = self.evidence["counts"]
        baseline_rows = [
            ("Evidence schema", self.evidence["schemaVersion"]),
            ("Generated", self.evidence["generatedAt"]),
            ("Workflows", str(counts["workflows"])),
            ("Workflow queue families", str(counts["workflowQueueFamilies"])),
            ("Internal routes", str(counts["internalRoutes"])),
            ("Diagrams", str(counts["diagrams"])),
            ("Executable evidence links", str(counts["testEvidenceLinks"])),
            ("Document families / stakeholder families", f"{counts['documentTypes']} / {counts['stakeholderTypes']}"),
            ("Material metadata children", str(counts["materialChildren"])),
            ("Operational requirements", "152 implemented of 152"),
        ]
        self.add_label_value_table(baseline_rows)
        self.add_heading("Primary generated references", 2)
        for path_value in [
            "docs/END_TO_END_WORKFLOWS.md",
            "docs/WORKSPACE_TAB_SPECIFICATION.md",
            "docs/INTERNAL_SYSTEM_WORKFLOW_MAP.md",
            "docs/PLATFORM_REFERENCE.md",
            "docs/METADATA_DISAGGREGATION.md",
            "docs/end-to-end-workflow-evidence.json",
            "docs/internal-system-capability-map.json",
        ]:
            self.add_bullet(path_value)
        self.add_callout(
            "Final note",
            "This handbook is deliberately explicit about local implementation and external boundaries. That distinction allows teams to use the "
            "document as a reliable product, migration and acceptance reference without overstating production readiness.",
            "positive",
        )


def extract_page_map(pdf_path: Path, evidence: dict[str, Any], output_path: Path) -> dict[str, int]:
    reader = PdfReader(str(pdf_path))
    page_texts = [(page.extract_text() or "").upper().replace("\u00a0", " ") for page in reader.pages]
    result: dict[str, int] = {}

    def locate(key: str, marker: str, occurrence: str = "first") -> None:
        matches = [index + 1 for index, text in enumerate(page_texts) if marker.upper() in text]
        if not matches:
            raise ValueError(f"Could not locate page marker {marker!r} for {key} in {pdf_path}")
        physical = matches[0] if occurrence == "first" else matches[-1]
        result[key] = max(1, physical - 1)  # Cover has no displayed page number; main section starts at 1.

    # The linked contents repeat these labels before the actual sections.
    locate("reader_orientation", "READER ORIENTATION", "last")
    locate("system_overview", "WHOLE-SYSTEM VIEW", "last")
    locate("operating_model", "OPERATING MODEL", "last")
    for group in GROUPS:
        locate(f"part_{group['id']}", f"PART {group['id']} OVERVIEW", "last")
        for workflow_id in group["workflows"]:
            locate(workflow_id, f"WORKFLOW {workflow_id}", "last")
    for letter in "ABCDEFGHI":
        locate(f"appendix_{letter}", f"APPENDIX {letter} REFERENCE", "last")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return result


def audit_docx(docx_path: Path) -> dict[str, Any]:
    document = Document(docx_path)
    headings = [paragraph.text for paragraph in document.paragraphs if paragraph.style.name.startswith("Heading")]
    image_count = len(document.inline_shapes)
    table_count = len(document.tables)
    workflow_markers = [paragraph.text for paragraph in document.paragraphs if paragraph.text.startswith("WORKFLOW WF-")]
    missing = [f"WF-{index:03d}" for index in range(1, 32) if f"WORKFLOW WF-{index:03d}" not in workflow_markers]
    if missing:
        raise ValueError(f"Missing workflow markers: {missing}")
    if image_count != 34:  # UNDP + SGP cover marks, overview, 31 workflows.
        raise ValueError(f"Expected 34 inline images, found {image_count}.")
    return {
        "headings": len(headings),
        "tables": table_count,
        "images": image_count,
        "workflows": len(workflow_markers),
        "sha256": hashlib.sha256(docx_path.read_bytes()).hexdigest(),
        "bytes": docx_path.stat().st_size,
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--evidence", type=Path, default=DEFAULT_EVIDENCE)
    parser.add_argument("--internal-map", type=Path, default=DEFAULT_INTERNAL_MAP)
    parser.add_argument("--assets", type=Path, default=DEFAULT_ASSETS)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--page-map", type=Path)
    parser.add_argument("--extract-pages", type=Path, help="Extract verified TOC page numbers from a rendered PDF instead of building.")
    parser.add_argument("--page-map-output", type=Path, default=Path("/private/tmp/sgp-workflow-handbook/page-map.json"))
    parser.add_argument("--audit", action="store_true", help="Audit the built DOCX after saving.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    evidence = json.loads(args.evidence.read_text(encoding="utf-8"))
    if args.extract_pages:
        page_map = extract_page_map(args.extract_pages, evidence, args.page_map_output)
        print(f"Extracted {len(page_map)} verified page numbers to {args.page_map_output}.")
        return
    internal_map = json.loads(args.internal_map.read_text(encoding="utf-8")) if args.internal_map.exists() else {}
    page_map = json.loads(args.page_map.read_text(encoding="utf-8")) if args.page_map and args.page_map.exists() else {}
    builder = HandbookBuilder(evidence, internal_map, args.assets, page_map)
    document = builder.build()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    document.save(args.output)
    print(f"Built {args.output}.")
    if args.audit:
        print(json.dumps(audit_docx(args.output), indent=2))


if __name__ == "__main__":
    main()
