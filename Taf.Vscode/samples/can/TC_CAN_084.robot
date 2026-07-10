*** Settings ***
    Documentation        验证 gateway.dbc 中 RadarMsg.RadarStatus（雷达状态）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN RadarMsg.RadarStatus 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 RadarMsg.RadarStatus（雷达状态）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_084] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / RadarMsg (0x113)
    [Teardown]    Log    [TC_CAN_084] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.RadarMsg.RadarStatus
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.RadarMsg}    ${CAN.Gateway.RadarMsg.RadarStatus}    >= 0
    Log    CAN.Gateway.RadarMsg.RadarStatus 断言通过: >= 0

*** Keywords ***
