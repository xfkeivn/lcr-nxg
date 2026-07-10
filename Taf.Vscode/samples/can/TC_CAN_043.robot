*** Settings ***
    Documentation        验证 gateway.dbc 中 TransMsg.TransSpeed（输入轴转速）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN TransMsg.TransSpeed 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 TransMsg.TransSpeed（输入轴转速）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_043] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / TransMsg (0x109)
    [Teardown]    Log    [TC_CAN_043] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.TransMsg.TransSpeed
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.TransMsg}    ${CAN.Gateway.TransMsg.TransSpeed}    >= 0
    Log    CAN.Gateway.TransMsg.TransSpeed 断言通过: >= 0

*** Keywords ***
